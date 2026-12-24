import * as Haptics from "expo-haptics";
import { Link } from "expo-router";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { ThemedText } from "@/components/themed-text";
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
            Usá un nombre corto o código anónimo (ej. BK-001) para guardar las mediciones de forma
            privada en este teléfono.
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
      ? "1 sesión guardada"
      : `${activeProfile.sessionsCount} sesiones guardadas`;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: brand.surface, borderColor: brand.border, boxShadow: shadows.card },
      ]}
    >
      <View style={styles.activeRow}>
        <View style={[styles.avatar, { backgroundColor: brand.primarySoft }]}>
          <ThemedText variant="headline" style={{ color: brand.primary }}>
            {activeProfile.code.slice(0, 2).toUpperCase()}
          </ThemedText>
        </View>

        <View style={styles.activeInfo}>
          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
            Perfil activo
          </ThemedText>
          <ThemedText variant="headline" style={{ color: brand.textPrimary }} numberOfLines={1}>
            {activeProfile.code}
          </ThemedText>
          <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
            {activeProfile.ageYears} años ·{" "}
            {activeProfile.wearsGlasses ? "Usa anteojos" : "Sin anteojos"} · {sessionsLabel}
          </ThemedText>
        </View>

        <Link href="/profile-form" asChild>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Nuevo perfil"
            style={({ pressed }) => [
              styles.addChip,
              {
                backgroundColor: brand.primarySoft,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <ThemedText variant="caption" style={{ color: brand.primary, fontWeight: "700" }}>
              + Nuevo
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
                    backgroundColor: isSelected ? brand.primary : brand.canvas,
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
  card: {
    padding: spacing.md,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    gap: spacing.smMd,
  },
  textGroup: {
    gap: spacing.xs,
  },
  activeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.smMd,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  activeInfo: {
    flex: 1,
    gap: 2,
  },
  addChip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
    minHeight: 36,
    justifyContent: "center",
  },
  switcherRow: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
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
