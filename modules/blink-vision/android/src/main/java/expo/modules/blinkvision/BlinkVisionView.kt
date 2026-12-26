package expo.modules.blinkvision

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Matrix
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Size
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarker
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarkerResult
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class BlinkVisionView(
  context: Context,
  appContext: AppContext
) : ExpoView(context, appContext) {

  /**
   * Required so CameraX PreviewView's asynchronously added TextureView
   * receives Android measure/layout passes inside React Native's View hierarchy.
   */
  override val shouldUseAndroidLayout: Boolean = true

  private val onBlinkFrame by EventDispatcher()
  private val onVisionError by EventDispatcher()
  private val onVisionReady by EventDispatcher()

  private val mainHandler = Handler(Looper.getMainLooper())
  private val previewView = PreviewView(context).apply {
    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
    scaleType = PreviewView.ScaleType.FILL_CENTER
    layoutParams = LayoutParams(
      ViewGroup.LayoutParams.MATCH_PARENT,
      ViewGroup.LayoutParams.MATCH_PARENT
    )
  }

  private var cameraExecutor: ExecutorService = Executors.newSingleThreadExecutor()
  private var cameraProvider: ProcessCameraProvider? = null
  private var faceLandmarker: FaceLandmarker? = null

  private var isActive = false
  private var showPreview = true
  private var isCameraStarted = false
  private var isDestroyed = false

  private val isAnalyzing = AtomicBoolean(false)
  private var lastDispatchedFrameMs: Long = 0L

  @Volatile
  private var latestBrightness: Double = 0.5

  @Volatile
  private var currentFps: Double = 0.0
  private var fpsWindowStartMs: Long = 0L
  private var fpsFrameCount: Int = 0

  init {
    addView(previewView)
  }

  fun setActive(active: Boolean) {
    if (isDestroyed) return
    isActive = active
    setKeepScreenOnFlag(active)
    if (active) {
      startPipelineIfReady()
    } else {
      stopCamera()
    }
  }

  fun setShowPreview(show: Boolean) {
    if (isDestroyed) return
    val changed = showPreview != show
    showPreview = show
    mainHandler.post {
      previewView.visibility = if (show) View.VISIBLE else View.GONE
      if (show && isLaidOut) {
        measureAndLayout()
      }
      if (changed && isActive && isCameraStarted) {
        stopCamera()
        startPipelineIfReady()
      }
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (isActive && !isCameraStarted) {
      startPipelineIfReady()
    }
  }

  override fun onDetachedFromWindow() {
    setKeepScreenOnFlag(false)
    stopCamera()
    super.onDetachedFromWindow()
  }

  private fun setKeepScreenOnFlag(keepOn: Boolean) {
    mainHandler.post {
      keepScreenOn = keepOn
      val window = appContext.currentActivity?.window ?: return@post
      if (keepOn) {
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      } else {
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      }
    }
  }

  private fun hasCameraPermission(): Boolean {
    return ContextCompat.checkSelfPermission(
      context,
      Manifest.permission.CAMERA
    ) == PackageManager.PERMISSION_GRANTED
  }

  private fun ensureFaceLandmarker(): FaceLandmarker? {
    faceLandmarker?.let { return it }
    return try {
      val baseOptions = BaseOptions.builder()
        .setModelAssetPath("face_landmarker.task")
        .build()

      val options = FaceLandmarker.FaceLandmarkerOptions.builder()
        .setBaseOptions(baseOptions)
        .setRunningMode(RunningMode.LIVE_STREAM)
        .setNumFaces(1)
        .setMinFaceDetectionConfidence(0.5f)
        .setMinFacePresenceConfidence(0.5f)
        .setMinTrackingConfidence(0.5f)
        .setOutputFaceBlendshapes(true)
        .setResultListener { result, _ ->
          handleLandmarkerResult(result)
        }
        .setErrorListener { error ->
          emitError("MediaPipe error: ${error.message ?: "unknown"}")
        }
        .build()

      FaceLandmarker.createFromOptions(context, options).also {
        faceLandmarker = it
      }
    } catch (e: Exception) {
      emitError("Failed to initialize MediaPipe FaceLandmarker: ${e.message}")
      null
    }
  }

  private fun startPipelineIfReady() {
    if (isDestroyed || isCameraStarted) return
    if (!hasCameraPermission()) {
      emitError("Camera permission not granted")
      return
    }

    val lifecycleOwner = appContext.currentActivity as? LifecycleOwner
    if (lifecycleOwner == null) {
      emitError("Activity does not implement LifecycleOwner")
      return
    }

    if (cameraExecutor.isShutdown) {
      cameraExecutor = Executors.newSingleThreadExecutor()
    }

    cameraExecutor.execute {
      val landmarker = ensureFaceLandmarker() ?: return@execute
      mainHandler.post {
        if (isDestroyed || !isActive) return@post
        bindCamera(lifecycleOwner, landmarker)
      }
    }
  }

  private fun bindCamera(lifecycleOwner: LifecycleOwner, landmarker: FaceLandmarker) {
    val providerFuture = ProcessCameraProvider.getInstance(context)
    providerFuture.addListener({
      if (isDestroyed || !isActive) return@addListener
      try {
        val provider = providerFuture.get()
        cameraProvider = provider
        provider.unbindAll()

        val resolutionSelector = ResolutionSelector.Builder()
          .setResolutionStrategy(
            ResolutionStrategy(
              Size(640, 480),
              ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER
            )
          )
          .build()

        val imageAnalysis = ImageAnalysis.Builder()
          .setResolutionSelector(resolutionSelector)
          .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
          .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
          .build()

        imageAnalysis.setAnalyzer(cameraExecutor) { imageProxy ->
          analyzeFrame(imageProxy, landmarker)
        }

        val cameraSelector = CameraSelector.DEFAULT_FRONT_CAMERA

        if (showPreview) {
          previewView.visibility = View.VISIBLE
          val preview = Preview.Builder().build().also {
            it.surfaceProvider = previewView.surfaceProvider
          }
          provider.bindToLifecycle(lifecycleOwner, cameraSelector, preview, imageAnalysis)
          post {
            if (isLaidOut) {
              measureAndLayout()
            }
          }
        } else {
          previewView.visibility = View.GONE
          provider.bindToLifecycle(lifecycleOwner, cameraSelector, imageAnalysis)
        }

        isCameraStarted = true
        isAnalyzing.set(false)
        fpsWindowStartMs = SystemClock.uptimeMillis()
        fpsFrameCount = 0
        onVisionReady(mapOf("ready" to true))
      } catch (e: Exception) {
        emitError("Failed to bind front camera: ${e.message}")
      }
    }, ContextCompat.getMainExecutor(context))
  }

  private fun analyzeFrame(imageProxy: ImageProxy, landmarker: FaceLandmarker) {
    if (isDestroyed || !isActive || !isAnalyzing.compareAndSet(false, true)) {
      imageProxy.close()
      return
    }

    try {
      val rawBitmap = imageProxy.toBitmap()
      val rotationDegrees = imageProxy.imageInfo.rotationDegrees
      val uprightBitmap = transformFrontCameraBitmap(rawBitmap, rotationDegrees)

      latestBrightness = estimateBrightness(uprightBitmap)
      updateFps()

      val nowMs = SystemClock.uptimeMillis()
      val monotonicMs = if (nowMs <= lastDispatchedFrameMs) lastDispatchedFrameMs + 1L else nowMs
      lastDispatchedFrameMs = monotonicMs

      val mpImage = BitmapImageBuilder(uprightBitmap).build()
      landmarker.detectAsync(mpImage, monotonicMs)

      if (uprightBitmap !== rawBitmap) {
        rawBitmap.recycle()
      }
    } catch (e: Exception) {
      emitError("Frame analysis error: ${e.message}")
    } finally {
      imageProxy.close()
      isAnalyzing.set(false)
    }
  }

  private fun transformFrontCameraBitmap(source: Bitmap, rotationDegrees: Int): Bitmap {
    val matrix = Matrix().apply {
      postRotate(rotationDegrees.toFloat())
      postScale(-1f, 1f)
    }
    return Bitmap.createBitmap(source, 0, 0, source.width, source.height, matrix, false)
  }

  private fun estimateBrightness(bitmap: Bitmap): Double {
    val width = bitmap.width
    val height = bitmap.height
    if (width <= 0 || height <= 0) return 0.5

    val stepX = (width / 10).coerceAtLeast(1)
    val stepY = (height / 10).coerceAtLeast(1)
    var sumLuma = 0.0
    var samples = 0

    var y = stepY
    while (y < height - stepY) {
      var x = stepX
      while (x < width - stepX) {
        val pixel = bitmap.getPixel(x, y)
        val r = (pixel shr 16) and 0xFF
        val g = (pixel shr 8) and 0xFF
        val b = pixel and 0xFF
        sumLuma += (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
        samples += 1
        x += stepX
      }
      y += stepY
    }

    return if (samples > 0) sumLuma / samples else 0.5
  }

  private fun updateFps() {
    val now = SystemClock.uptimeMillis()
    fpsFrameCount += 1
    val elapsed = now - fpsWindowStartMs
    if (elapsed >= 1000L) {
      currentFps = (fpsFrameCount * 1000.0) / elapsed.toDouble()
      fpsWindowStartMs = now
      fpsFrameCount = 0
    }
  }

  private fun handleLandmarkerResult(result: FaceLandmarkerResult) {
    if (isDestroyed || !isActive) return

    val landmarksList = result.faceLandmarks()
    val hasFace = landmarksList.isNotEmpty() && landmarksList[0].isNotEmpty()

    val payload = mutableMapOf<String, Any>(
      "timestampMs" to result.timestampMs().toDouble(),
      "faceDetected" to hasFace,
      "brightness" to latestBrightness,
      "fps" to currentFps
    )

    if (hasFace) {
      val landmarks = landmarksList[0]
      var minX = 1.0f
      var maxX = 0.0f
      var minY = 1.0f
      var maxY = 0.0f
      for (lm in landmarks) {
        val lx = lm.x()
        val ly = lm.y()
        if (lx < minX) minX = lx
        if (lx > maxX) maxX = lx
        if (ly < minY) minY = ly
        if (ly > maxY) maxY = ly
      }
      payload["faceWidthRatio"] = (maxX - minX).toDouble().coerceIn(0.0, 1.0)
      payload["faceCenterX"] = ((minX + maxX) / 2.0f).toDouble().coerceIn(0.0, 1.0)
      payload["faceCenterY"] = ((minY + maxY) / 2.0f).toDouble().coerceIn(0.0, 1.0)

      val blendshapesOpt = result.faceBlendshapes()
      if (blendshapesOpt.isPresent && blendshapesOpt.get().isNotEmpty()) {
        val categories = blendshapesOpt.get()[0]
        for (cat in categories) {
          when (cat.categoryName()) {
            "eyeBlinkLeft" -> payload["eyeBlinkLeft"] = cat.score().toDouble()
            "eyeBlinkRight" -> payload["eyeBlinkRight"] = cat.score().toDouble()
          }
        }
      }
    }

    mainHandler.post {
      if (!isDestroyed && isActive) {
        onBlinkFrame(payload)
      }
    }
  }

  private fun stopCamera() {
    isCameraStarted = false
    isAnalyzing.set(false)
    mainHandler.post {
      try {
        cameraProvider?.unbindAll()
      } catch (_: Exception) {
        // Ignore unbind errors during teardown
      }
    }
  }

  private fun emitError(message: String) {
    mainHandler.post {
      if (!isDestroyed) {
        onVisionError(mapOf("message" to message))
      }
    }
  }

  fun cleanup() {
    if (isDestroyed) return
    isDestroyed = true
    isActive = false
    setKeepScreenOnFlag(false)
    stopCamera()
    try {
      faceLandmarker?.close()
      faceLandmarker = null
    } catch (_: Exception) {
      // Ignore close errors
    }
    if (!cameraExecutor.isShutdown) {
      cameraExecutor.shutdownNow()
    }
  }
}
