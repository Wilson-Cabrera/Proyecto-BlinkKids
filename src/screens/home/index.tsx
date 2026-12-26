import { Link } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/button";
import { ProfileBanner } from "@/components/profile-banner";
import { ThemedText } from "@/components/themed-text";
import { radius, shadows, spacing, useBrandColors } from "@/theme";

export function HomeScreen() {
  const brand = useBrandColors();

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: brand.canvas }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        <View style={styles.header}>
          <BrandLogo size="lg" showTagline />
          <View
            style={[
              styles.privacyPill,
              { backgroundColor: brand.primarySoft, borderColor: brand.border },
            ]}
          >
            <ThemedText variant="caption" style={{ color: brand.primary }}>
              Privacidad activa: la cámara nunca graba video ni fotos
            </ThemedText>
          </View>
        </View>

        <ProfileBanner />

        <View style={styles.section}>
          <ThemedText variant="title" style={{ color: brand.textPrimary }}>
            Elegí una evaluación
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
            Diseñada para cuidar tu vista en casa y acompañar tus controles oftalmológicos.
          </ThemedText>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: brand.surface,
              borderColor: brand.primary,
              boxShadow: shadows.raised,
            },
          ]}
        >
          <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
            Análisis del Parpadeo
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
            Calibración guiada de 5 segundos y lectura o seguimiento suave mientras medimos tus
            parpadeos completos e incompletos.
          </ThemedText>
          <Link href="/test/blink-analysis" asChild>
            <Button
              title="Iniciar evaluación"
              variant="primary"
              testID="home-start-blink-analysis"
            />
          </Link>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: brand.surface,
              borderColor: brand.secondary,
              boxShadow: shadows.raised,
            },
          ]}
        >
          <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
            Visual Stability Test
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
            Contanos cuándo ves borroso y si parpadear te ayuda a recuperar la nitidez al instante.
          </ThemedText>
          <Link href="/test/visual-stability" asChild>
            <Button
              title="Iniciar prueba"
              variant="primary"
              testID="home-start-stability-test"
            />
          </Link>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: brand.surface,
              borderColor: brand.border,
              boxShadow: shadows.card,
            },
          ]}
        >
          <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
            Laboratorio de Parpadeo
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
            Herramienta técnica en vivo para probar FPS, encuadre y señal ocular de MediaPipe.
          </ThemedText>
          <Link href="/vision-lab" asChild>
            <Button
              title="Abrir laboratorio en vivo"
              variant="secondary"
              testID="home-open-vision-lab"
            />
          </Link>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: spacing.mdLg,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  header: {
    gap: spacing.smMd,
  },
  privacyPill: {
    alignSelf: "flex-start",
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  section: {
    gap: spacing.xs,
  },
  card: {
    padding: spacing.mdLg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.smMd,
  },
});
