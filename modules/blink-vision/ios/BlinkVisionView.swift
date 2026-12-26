import ExpoModulesCore
import UIKit

/// iOS view placeholder preserving API parity until MediaPipeTasksVision SPM
/// is wired on macOS / Xcode during the iOS validation phase.
class BlinkVisionView: ExpoView {
  let onBlinkFrame = EventDispatcher()
  let onVisionError = EventDispatcher()
  let onVisionReady = EventDispatcher()

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    backgroundColor = .black
  }

  func setActive(_ active: Bool) {
    DispatchQueue.main.async {
      UIApplication.shared.isIdleTimerDisabled = active
    }
    if active {
      onVisionError([
        "message": "El motor nativo de visión iOS se activará en la fase de compilación con Xcode/SPM."
      ])
    }
  }

  override func removeFromSuperview() {
    DispatchQueue.main.async {
      UIApplication.shared.isIdleTimerDisabled = false
    }
    super.removeFromSuperview()
  }

  deinit {
    DispatchQueue.main.async {
      UIApplication.shared.isIdleTimerDisabled = false
    }
  }

  func setShowPreview(_ show: Bool) {
    isHidden = !show
  }
}
