import * as Haptics from "expo-haptics";
import { Link } from "expo-router";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
import { formatDailyScreenHours, formatVisionCorrection } from "@/core/profile-context";
import { useDatabase } from "@/db";
import { radius, shadows, spacing, useBrandColors } from "@/theme";

export function ProfileBanner() {
  const brand = useBrandColors();
  const { isReady, profiles, activeProfile, selectActiveProfile } = useDatabase();

  if (!isReady) {
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
        ]}
      >
        <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
          Cargando perfiles locales...
        </ThemedText>
      </View>
    );
  }

  if (!activeProfile) {
    return (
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
        <View style={styles.textGroup}>
          <ThemedText variant="headline" style={{ color: brand.textPrimary }}>
            Creá el primer perfil
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: brand.textSecondary }}>
            Agregá un nombre o apodo (ej. Sofía) para guardar las pruebas de forma privada en este
            teléfono.
          </ThemedText>
        </View>
        <Link href="/profile-form" asChild>
          <Button title="Crear perfil" variant="primary" testID="home-create-first-profile" />
        </Link>
      </View>
    );
  }

  const sessionsLabel =
    activeProfile.sessionsCount === 1
      ? "1 sesión"
      : `${activeProfile.sessionsCount} sesiones`;
  const correctionLabel = formatVisionCorrection(
    activeProfile.visionCorrection,
    activeProfile.wearsGlasses,
    true,
  );
  const screenLabel = formatDailyScreenHours(activeProfile.dailyScreenHours, true);
  const summaryMeta = [correctionLabel, screenLabel, sessionsLabel].filter(Boolean).join(" · ");

  return (
    <View style={styles.stripContainer}>
      <View
        style={[
          styles.compactBar,
          { backgroundColor: brand.surfaceMuted, borderColor: brand.border },
        ]}
      >
        <View style={[styles.avatar, { backgroundColor: brand.primary }]}>
          <ThemedText variant="subhead" style={{ color: brand.onPrimary, fontWeight: "700" }}>
            {activeProfile.code.slice(0, 2).toUpperCase()}
          </ThemedText>
        </View>

        <View style={styles.activeInfo}>
          <View style={styles.nameRow}>
            <ThemedText variant="headline" style={{ color: brand.textPrimary }} numberOfLines={1}>
              {activeProfile.code}
            </ThemedText>
            <View style={[styles.ageBadge, { backgroundColor: brand.surface }]}>
              <ThemedText variant="caption" style={{ color: brand.textSecondary, fontWeight: "600" }}>
                {activeProfile.ageYears} años
              </ThemedText>
            </View>
          </View>
          <ThemedText variant="caption" style={{ color: brand.textSecondary }} numberOfLines={1}>
            {summaryMeta}
          </ThemedText>
        </View>

        <Link href="/profile-form" asChild>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Nuevo perfil"
            style={({ pressed }) => [
              styles.addChip,
              {
                backgroundColor: brand.surface,
                borderColor: brand.border,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            <ThemedText variant="caption" style={{ color: brand.primary, fontWeight: "700" }}>
              + Perfil
            </ThemedText>
          </Pressable>
        </Link>
      </View>

      {profiles.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.switcherRow}
        >
          {profiles.map((profile) => {
            const isSelected = profile.id === activeProfile.id;
            return (
              <Pressable
                key={profile.id}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => {
                  if (!isSelected) {
                    Haptics.selectionAsync().catch(() => {});
                    selectActiveProfile(profile.id).catch(() => {});
                  }
                }}
                style={({ pressed }) => [
                  styles.profilePill,
                  {
                    backgroundColor: isSelected ? brand.primary : brand.surface,
                    borderColor: isSelected ? brand.primary : brand.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <ThemedText
                  variant="caption"
                  style={{
                    color: isSelected ? brand.onPrimary : brand.textPrimary,
                    fontWeight: isSelected ? "700" : "500",
                  }}
                >
                  {profile.code}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stripContainer: {
    gap: spacing.sm,
  },
  compactBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.smMd,
    paddingVertical: spacing.smMd,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
  },
  card: {
    padding: spacing.mdLg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.md,
  },
  textGroup: {
    gap: spacing.xs,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  activeInfo: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  ageBadge: {
    paddingVertical: 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
  },
  addChip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
    borderWidth: 1,
    minHeight: 34,
    justifyContent: "center",
  },
  switcherRow: {
    gap: spacing.sm,
  },
  profilePill: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
    borderWidth: 1,
    minHeight: 34,
    justifyContent: "center",
  },
});
