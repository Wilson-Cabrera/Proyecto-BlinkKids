import AVFoundation
import ExpoModulesCore

public class BlinkVisionModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BlinkVision")

    Function("isSupported") {
      false
    }

    AsyncFunction("hasCameraPermission") { () -> Bool in
      AVCaptureDevice.authorizationStatus(for: .video) == .authorized
    }

    AsyncFunction("requestCameraPermission") { (promise: Promise) in
      AVCaptureDevice.requestAccess(for: .video) { granted in
        promise.resolve(granted)
      }
    }

    View(BlinkVisionView.self) {
      Prop("active") { (view: BlinkVisionView, active: Bool) in
        view.setActive(active)
      }

      Prop("showPreview") { (view: BlinkVisionView, showPreview: Bool) in
        view.setShowPreview(showPreview)
      }

      Events("onBlinkFrame", "onVisionError", "onVisionReady")
    }
  }
}
