import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router/react-navigation";
import { router, useSegments } from "expo-router";
import { Stack } from "expo-router/stack";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { StyleSheet, useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useReducedMotion } from "react-native-reanimated";
import { DatabaseProvider, useDatabase } from "@/db";
import { useBrandColors } from "@/theme";

export { ErrorBoundary } from "expo-router";

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const brand = useBrandColors();
  const reducedMotion = useReducedMotion();
  const { isReady, onboardingCompleted, profiles } = useDatabase();
  const segments = useSegments();
  const didCheckInitialOnboardingRef = useRef(false);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(brand.canvas).catch(() => {});
  }, [brand.canvas]);

  useEffect(() => {
    if (!isReady) return;

    const onOnboarding = segments[0] === "onboarding";
    const needsInitialOnboarding =
      !didCheckInitialOnboardingRef.current && !onboardingCompleted && profiles.length === 0;

    if (needsInitialOnboarding && !onOnboarding) {
      didCheckInitialOnboardingRef.current = true;
      // Hold splash screen until navigation to /onboarding settles to prevent Home flash.
      router.replace("/onboarding");
      return;
    }

    didCheckInitialOnboardingRef.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, [isReady, onboardingCompleted, profiles.length, segments]);

  if (!isReady) {
    return null;
  }

  return (
    <Stack
      screenOptions={{
        animation: reducedMotion ? "fade" : "default",
        headerShadowVisible: false,
        headerStyle: { backgroundColor: brand.canvas },
        headerTintColor: brand.textPrimary,
        contentStyle: { backgroundColor: brand.canvas },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="onboarding"
        options={{
          headerShown: false,
          gestureEnabled: false,
          animation: "fade",
        }}
      />
      <Stack.Screen
        name="profile-form"
        options={{
          presentation: "modal",
          title: "Perfil de paciente",
          headerBackButtonDisplayMode: "minimal",
        }}
      />
      <Stack.Screen
        name="test/blink-analysis"
        options={{
          title: "Análisis del Parpadeo",
          headerBackButtonDisplayMode: "minimal",
        }}
      />
      <Stack.Screen
        name="test/visual-stability"
        options={{
          title: "Visual Stability Test",
          headerBackButtonDisplayMode: "minimal",
        }}
      />
      <Stack.Screen
        name="session/[id]"
        options={{
          title: "Detalle de sesión",
          headerBackButtonDisplayMode: "minimal",
        }}
      />
      <Stack.Screen
        name="vision-lab"
        options={{
          title: "Laboratorio de Parpadeo",
          headerBackButtonDisplayMode: "minimal",
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
        <DatabaseProvider>
          <StatusBar style="auto" />
          <RootNavigator />
        </DatabaseProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
