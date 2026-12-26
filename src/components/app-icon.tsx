import { SymbolView, type SFSymbol } from "expo-symbols";
import { Platform, StyleSheet, View } from "react-native";

export type AppIconName = "eye" | "target" | "shield" | "check" | "sliders" | "clock" | "chevron";

const SF_MAP: Record<AppIconName, SFSymbol> = {
  eye: "eye.fill",
  target: "scope",
  shield: "lock.shield.fill",
  check: "checkmark",
  sliders: "slider.horizontal.3",
  clock: "clock",
  chevron: "chevron.right",
};

/**
 * Platform-native icon primitive: SF Symbols on iOS and crisp geometric vector shapes on Android/Web.
 * Avoids emojis and requires zero additional native icon font bundles.
 */
export function AppIcon({
  name,
  size = 20,
  color,
}: {
  name: AppIconName;
  size?: number;
  color: string;
}) {
  if (Platform.OS === "ios") {
    return (
      <SymbolView
        name={SF_MAP[name]}
        tintColor={color}
        size={size}
        resizeMode="scaleAspectFit"
      />
    );
  }

  return <GeometricFallbackIcon name={name} size={size} color={color} />;
}

function GeometricFallbackIcon({
  name,
  size,
  color,
}: {
  name: AppIconName;
  size: number;
  color: string;
}) {
  const stroke = Math.max(1.8, Number((size * 0.1).toFixed(1)));

  switch (name) {
    case "eye":
      return (
        <View style={[styles.box, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.92,
              height: size * 0.56,
              borderRadius: size * 0.45,
              borderWidth: stroke,
              borderColor: color,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: size * 0.28,
                height: size * 0.28,
                borderRadius: size,
                backgroundColor: color,
              }}
            />
          </View>
        </View>
      );

    case "target":
      return (
        <View style={[styles.box, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.84,
              height: size * 0.84,
              borderRadius: size,
              borderWidth: stroke,
              borderColor: color,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: size * 0.42,
                height: size * 0.42,
                borderRadius: size,
                borderWidth: stroke,
                borderColor: color,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: size * 0.16,
                  height: size * 0.16,
                  borderRadius: size,
                  backgroundColor: color,
                }}
              />
            </View>
          </View>
        </View>
      );

    case "shield":
      return (
        <View style={[styles.box, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.72,
              height: size * 0.84,
              borderTopLeftRadius: size * 0.16,
              borderTopRightRadius: size * 0.16,
              borderBottomLeftRadius: size * 0.42,
              borderBottomRightRadius: size * 0.42,
              borderWidth: stroke,
              borderColor: color,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: size * 0.26,
                height: size * 0.15,
                borderLeftWidth: stroke,
                borderBottomWidth: stroke,
                borderColor: color,
                transform: [{ rotate: "-45deg" }, { translateY: -size * 0.04 }],
              }}
            />
          </View>
        </View>
      );

    case "check":
      return (
        <View style={[styles.box, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.56,
              height: size * 0.3,
              borderLeftWidth: stroke * 1.15,
              borderBottomWidth: stroke * 1.15,
              borderColor: color,
              transform: [{ rotate: "-45deg" }, { translateY: -size * 0.06 }],
            }}
          />
        </View>
      );

    case "sliders":
      return (
        <View
          style={[
            styles.box,
            { width: size, height: size, justifyContent: "space-evenly", paddingVertical: size * 0.1 },
          ]}
        >
          {[0.25, 0.65, 0.4].map((pos, idx) => (
            <View
              key={idx}
              style={{
                width: size * 0.82,
                height: stroke,
                backgroundColor: color,
                borderRadius: stroke,
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  position: "absolute",
                  left: `${pos * 100}%`,
                  width: size * 0.22,
                  height: size * 0.22,
                  marginLeft: -(size * 0.11),
                  borderRadius: size,
                  backgroundColor: color,
                }}
              />
            </View>
          ))}
        </View>
      );

    case "clock":
      return (
        <View style={[styles.box, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.82,
              height: size * 0.82,
              borderRadius: size,
              borderWidth: stroke,
              borderColor: color,
              position: "relative",
            }}
          >
            <View
              style={{
                position: "absolute",
                left: "48%",
                top: "20%",
                width: stroke,
                height: "32%",
                backgroundColor: color,
                borderRadius: stroke,
              }}
            />
            <View
              style={{
                position: "absolute",
                left: "48%",
                top: "48%",
                width: "28%",
                height: stroke,
                backgroundColor: color,
                borderRadius: stroke,
              }}
            />
          </View>
        </View>
      );

    case "chevron":
      return (
        <View style={[styles.box, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.36,
              height: size * 0.36,
              borderTopWidth: stroke,
              borderRightWidth: stroke,
              borderColor: color,
              transform: [{ rotate: "45deg" }, { translateX: -size * 0.06 }],
            }}
          />
        </View>
      );
  }
}

const styles = StyleSheet.create({
  box: {
    alignItems: "center",
    justifyContent: "center",
  },
});
