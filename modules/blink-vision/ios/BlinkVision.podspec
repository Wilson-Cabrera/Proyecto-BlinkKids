Pod::Spec.new do |s|
  s.name           = 'BlinkVision'
  s.version        = '0.1.0'
  s.summary        = 'Local Expo native module for Blink Kids real-time blink analysis'
  s.description    = 'Front camera + MediaPipe Face Landmarker eye closure stream for Blink Kids.'
  s.license        = 'MIT'
  s.author         = 'Vorticer'
  s.homepage       = 'https://github.com/Wilson-Cabrera/Proyecto-BlinkKids'
  s.platforms      = {
    :ios => '16.4'
  }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/Wilson-Cabrera/Proyecto-BlinkKids.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
