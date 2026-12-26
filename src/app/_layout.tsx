import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router/react-navigation";
import { Stack } from "expo-router/stack";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "react-native";
import { DatabaseProvider } from "@/db";
import { useBrandColors } from "@/theme";

export default function RootLayout() {
  const brand = useBrandColors();
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <DatabaseProvider>
        <StatusBar style="auto" />
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerStyle: { backgroundColor: brand.canvas },
            headerTintColor: brand.textPrimary,
            contentStyle: { backgroundColor: brand.canvas },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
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
      </DatabaseProvider>
    </ThemeProvider>
  );
}
