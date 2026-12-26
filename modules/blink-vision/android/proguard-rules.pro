# Keep BlinkVision Expo module, view, and native MediaPipe / CameraX reflection targets under R8
-keep class expo.modules.blinkvision.** { *; }
-keepclassmembers class expo.modules.blinkvision.** { *; }

-keep class com.google.mediapipe.** { *; }
-keepclassmembers class com.google.mediapipe.** { *; }
-dontwarn com.google.mediapipe.**

-keepclassmembers class * extends com.google.protobuf.GeneratedMessageLite { *; }

-keep class com.google.ai.edge.litert.** { *; }
-dontwarn com.google.ai.edge.litert.**

-keep class org.tensorflow.lite.** { *; }
-dontwarn org.tensorflow.lite.**

-keep class com.google.common.flogger.** { *; }
-dontwarn com.google.common.flogger.**

-keep class androidx.camera.** { *; }
-dontwarn androidx.camera.**
