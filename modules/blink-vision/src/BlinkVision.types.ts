import type { ViewProps } from "react-native";

export interface BlinkFrameNativeEvent {
  /** Native monotonic frame timestamp in ms. */
  timestampMs: number;
  faceDetected: boolean;
  /** MediaPipe eyeBlinkLeft blendshape (0..1), undefined/null if face lost. */
  eyeBlinkLeft?: number | null;
  /** MediaPipe eyeBlinkRight blendshape (0..1), undefined/null if face lost. */
  eyeBlinkRight?: number | null;
  /** Normalized face width relative to frame width (0..1). */
  faceWidthRatio?: number | null;
  /** Normalized face center X (0..1). */
  faceCenterX?: number | null;
  /** Normalized face center Y (0..1). */
  faceCenterY?: number | null;
  /** Estimated center frame brightness (0..1). */
  brightness: number;
  /** Rolling native analysis frames per second. */
  fps: number;
}

export interface VisionErrorNativeEvent {
  message: string;
}

export interface VisionReadyNativeEvent {
  ready: boolean;
}

export type BlinkVisionViewProps = {
  /** Enables or pauses front camera + MediaPipe FaceLandmarker stream. */
  active: boolean;
  /** Whether the camera preview layer should be visible (true during calibration/lab). */
  showPreview?: boolean;
  onBlinkFrame?: (event: { nativeEvent: BlinkFrameNativeEvent }) => void;
  onVisionError?: (event: { nativeEvent: VisionErrorNativeEvent }) => void;
  onVisionReady?: (event: { nativeEvent: VisionReadyNativeEvent }) => void;
} & ViewProps;
