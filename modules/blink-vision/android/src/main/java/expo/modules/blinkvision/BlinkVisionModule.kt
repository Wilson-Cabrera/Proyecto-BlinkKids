package expo.modules.blinkvision

import android.Manifest
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BlinkVisionModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BlinkVision")

    Function("isSupported") {
      true
    }

    AsyncFunction("hasCameraPermission") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      ContextCompat.checkSelfPermission(
        context,
        Manifest.permission.CAMERA
      ) == PackageManager.PERMISSION_GRANTED
    }

    View(BlinkVisionView::class) {
      Prop("active") { view: BlinkVisionView, active: Boolean ->
        view.setActive(active)
      }

      Prop("showPreview") { view: BlinkVisionView, showPreview: Boolean ->
        view.setShowPreview(showPreview)
      }

      Events("onBlinkFrame", "onVisionError", "onVisionReady")

      OnViewDestroys { view: BlinkVisionView ->
        view.cleanup()
      }
    }
  }
}
