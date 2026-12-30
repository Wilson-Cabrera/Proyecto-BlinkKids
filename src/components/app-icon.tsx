import { SymbolView, type SFSymbol } from "expo-symbols";
import { Platform, StyleSheet, View } from "react-native";

export type AppIconName =
  | "eye"
  | "target"
  | "shield"
  | "check"
  | "sliders"
  | "clock"
  | "chevron"
  | "chevronDown"
  | "camera"
  | "back"
  | "close"
  | "user"
  | "book";

const SF_MAP: Record<AppIconName, SFSymbol> = {
  eye: "eye.fill",
  target: "scope",
  shield: "lock.shield.fill",
  check: "checkmark",
  sliders: "slider.horizontal.3",
  clock: "clock",
  chevron: "chevron.right",
  chevronDown: "chevron.down",
  camera: "camera.fill",
  back: "chevron.left",
  close: "xmark",
  user: "person.crop.circle.fill",
  book: "book.fill",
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
            {
              width: size,
              height: size,
              justifyContent: "space-evenly",
              paddingVertical: size * 0.1,
            },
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

    case "chevronDown":
      return (
        <View style={[styles.box, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.38,
              height: size * 0.38,
              borderRightWidth: stroke,
              borderBottomWidth: stroke,
              borderColor: color,
              transform: [{ rotate: "45deg" }, { translateY: -size * 0.08 }],
            }}
          />
        </View>
      );

    case "back":
      return (
        <View style={[styles.box, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.4,
              height: size * 0.4,
              borderLeftWidth: stroke * 1.1,
              borderBottomWidth: stroke * 1.1,
              borderColor: color,
              transform: [{ rotate: "45deg" }, { translateX: size * 0.07 }],
            }}
          />
        </View>
      );

    case "close":
      return (
        <View style={[styles.box, { width: size, height: size }]}>
          <View
            style={{
              position: "absolute",
              width: size * 0.64,
              height: stroke * 1.1,
              borderRadius: stroke,
              backgroundColor: color,
              transform: [{ rotate: "45deg" }],
            }}
          />
          <View
            style={{
              position: "absolute",
              width: size * 0.64,
              height: stroke * 1.1,
              borderRadius: stroke,
              backgroundColor: color,
              transform: [{ rotate: "-45deg" }],
            }}
          />
        </View>
      );

    case "camera":
      return (
        <View style={[styles.box, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.34,
              height: size * 0.14,
              borderTopLeftRadius: size * 0.08,
              borderTopRightRadius: size * 0.08,
              backgroundColor: color,
              marginBottom: -1,
            }}
          />
          <View
            style={{
              width: size * 0.86,
              height: size * 0.62,
              borderRadius: size * 0.18,
              borderWidth: stroke,
              borderColor: color,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: size * 0.3,
                height: size * 0.3,
                borderRadius: size,
                borderWidth: stroke,
                borderColor: color,
              }}
            />
          </View>
        </View>
      );

    case "user":
      return (
        <View style={[styles.box, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.34,
              height: size * 0.34,
              borderRadius: size,
              backgroundColor: color,
              marginBottom: size * 0.06,
            }}
          />
          <View
            style={{
              width: size * 0.64,
              height: size * 0.28,
              borderTopLeftRadius: size * 0.32,
              borderTopRightRadius: size * 0.32,
              backgroundColor: color,
            }}
          />
        </View>
      );

    case "book":
      return (
        <View style={[styles.box, { width: size, height: size }]}>
          <View
            style={{
              flexDirection: "row",
              width: size * 0.82,
              height: size * 0.64,
              borderRadius: size * 0.12,
              borderWidth: stroke,
              borderColor: color,
              overflow: "hidden",
            }}
          >
            <View style={{ flex: 1, borderRightWidth: stroke * 0.8, borderColor: color }} />
            <View style={{ flex: 1 }} />
          </View>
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
