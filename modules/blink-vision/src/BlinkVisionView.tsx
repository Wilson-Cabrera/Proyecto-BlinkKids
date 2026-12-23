import { requireNativeView } from "expo";
import type { ComponentType } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { BlinkVisionViewProps } from "./BlinkVision.types";
import { isBlinkVisionAvailable } from "./BlinkVisionModule";

let NativeBlinkVisionView: ComponentType<BlinkVisionViewProps> | null = null;
if (isBlinkVisionAvailable()) {
  NativeBlinkVisionView = requireNativeView<BlinkVisionViewProps>("BlinkVision");
}

export function BlinkVisionView(props: BlinkVisionViewProps) {
  if (!NativeBlinkVisionView) {
    return (
      <View style={[styles.fallback, props.style]}>
        <Text style={styles.fallbackTitle}>Cámara nativa no disponible aquí</Text>
        <Text style={styles.fallbackBody}>
          Abrí Blink Kids desde el Development Build (.apk) para activar MediaPipe en tiempo real.
        </Text>
      </View>
    );
  }

  return <NativeBlinkVisionView {...props} />;
}

const styles = StyleSheet.create({
  fallback: {
    backgroundColor: "#142433",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    gap: 8,
  },
  fallbackTitle: {
    color: "#EDF4FA",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  fallbackBody: {
    color: "#9CB2C7",
    fontSize: 13,
    textAlign: "center",
  },
});
