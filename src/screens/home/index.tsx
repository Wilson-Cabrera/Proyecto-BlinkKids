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
            Laboratorio de Parpadeo (Fase 1)
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
            Probá en vivo la detección real de MediaPipe: FPS, cierre ocular izquierdo/derecho y
            conteo de parpadeos completos e incompletos.
          </ThemedText>
          <Link href="/vision-lab" asChild>
            <Button
              title="Abrir cámara y probar"
              variant="primary"
              testID="home-open-vision-lab"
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
            Análisis del Parpadeo
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
            Mirá un video breve mientras medimos cuántos parpadeos completos e incompletos hacés.
          </ThemedText>
          <Button
            title="Próximamente (Fase 3)"
            variant="ghost"
            disabled
            testID="home-start-blink-analysis"
          />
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
            Visual Stability Test
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
            Contanos cuándo ves borroso y si parpadear te ayuda a recuperar la nitidez al instante.
          </ThemedText>
          <Button
            title="Próximamente (Fase 4)"
            variant="ghost"
            disabled
            testID="home-start-stability-test"
          />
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
