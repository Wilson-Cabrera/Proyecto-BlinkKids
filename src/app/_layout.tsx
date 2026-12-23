import { Stack } from "expo-router/stack";
import { StatusBar } from "expo-status-bar";
import { useBrandColors } from "@/theme";

export default function RootLayout() {
  const brand = useBrandColors();

  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: brand.canvas },
          headerTintColor: brand.textPrimary,
          contentStyle: { backgroundColor: brand.canvas },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen
          name="vision-lab"
          options={{
            title: "Laboratorio de Parpadeo",
            headerBackButtonDisplayMode: "minimal",
          }}
        />
      </Stack>
    </>
  );
}
