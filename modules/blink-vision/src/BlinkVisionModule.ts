import { requireOptionalNativeModule } from "expo";
import { PermissionsAndroid, Platform } from "react-native";

interface NativeBlinkVisionModule {
  isSupported(): boolean;
  hasCameraPermission(): Promise<boolean>;
  requestCameraPermission?: () => Promise<boolean>;
}

const nativeModule = requireOptionalNativeModule<NativeBlinkVisionModule>("BlinkVision");

export function isBlinkVisionAvailable(): boolean {
  return Boolean(nativeModule && nativeModule.isSupported());
}

export async function hasCameraPermission(): Promise<boolean> {
  if (Platform.OS === "android") {
    return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA);
  }
  if (!nativeModule) return false;
  return nativeModule.hasCameraPermission();
}

export async function requestCameraPermission(): Promise<boolean> {
  if (Platform.OS === "android") {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA, {
      title: "Permiso de cámara para Blink Kids",
      message:
        "Blink Kids usa la cámara frontal únicamente para analizar el parpadeo en tiempo real. Nunca se graban ni guardan videos ni fotos.",
      buttonPositive: "Permitir",
      buttonNegative: "Cancelar",
    });
    return result === PermissionsAndroid.RESULTS.GRANTED;
  }
  if (!nativeModule?.requestCameraPermission) return false;
  return nativeModule.requestCameraPermission();
}
