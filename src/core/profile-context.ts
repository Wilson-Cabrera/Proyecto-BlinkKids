import type {
  DailyScreenHours,
  EyeDropsUsage,
  EyeSymptom,
  PrimaryScreenDevice,
  VisionCorrection,
} from "./types.ts";

export interface ContextOption<T extends string> {
  value: T;
  label: string;
  shortLabel?: string;
}

export const VISION_CORRECTION_OPTIONS: readonly ContextOption<VisionCorrection>[] = [
  { value: "none", label: "No usa", shortLabel: "Sin corrección" },
  { value: "glasses", label: "Anteojos", shortLabel: "Usa anteojos" },
  { value: "contacts", label: "Lentes de contacto", shortLabel: "Lentes de contacto" },
  { value: "both", label: "Ambos", shortLabel: "Anteojos y lentes" },
] as const;

export const DAILY_SCREEN_HOURS_OPTIONS: readonly ContextOption<DailyScreenHours>[] = [
  { value: "under_2h", label: "Menos de 2 h", shortLabel: "< 2 h/día" },
  { value: "2_to_4h", label: "2 a 4 h", shortLabel: "2–4 h/día" },
  { value: "4_to_6h", label: "4 a 6 h", shortLabel: "4–6 h/día" },
  { value: "over_6h", label: "Más de 6 h", shortLabel: "+6 h/día" },
] as const;

export const PRIMARY_DEVICE_OPTIONS: readonly ContextOption<PrimaryScreenDevice>[] = [
  { value: "phone", label: "Celular" },
  { value: "tablet", label: "Tablet" },
  { value: "computer", label: "PC / Notebook" },
  { value: "tv_console", label: "TV / Consola" },
] as const;

export const EYE_SYMPTOM_OPTIONS: readonly ContextOption<EyeSymptom>[] = [
  { value: "dryness_burning", label: "Ardor o sequedad" },
  { value: "blurry_vision", label: "Visión borrosa" },
  { value: "eye_rubbing", label: "Se frota los ojos" },
  { value: "red_eyes", label: "Ojos rojos" },
  { value: "fatigue_headache", label: "Cansancio / dolor de cabeza" },
] as const;

export const EYE_DROPS_OPTIONS: readonly ContextOption<EyeDropsUsage>[] = [
  { value: "none", label: "No usa" },
  { value: "artificial_tears", label: "Lágrimas artificiales" },
  { value: "other_treatment", label: "Otro tratamiento" },
] as const;

export function correctionImpliesGlasses(correction: VisionCorrection): boolean {
  return correction === "glasses" || correction === "both";
}

export function resolveVisionCorrection(
  visionCorrection: VisionCorrection | undefined,
  wearsGlasses: boolean | undefined,
): VisionCorrection {
  if (visionCorrection) return visionCorrection;
  return wearsGlasses ? "glasses" : "none";
}

export function formatVisionCorrection(
  correction: VisionCorrection | undefined,
  wearsGlassesFallback = false,
  compact = false,
): string {
  const resolved = resolveVisionCorrection(correction, wearsGlassesFallback);
  const found = VISION_CORRECTION_OPTIONS.find((opt) => opt.value === resolved);
  if (!found) return wearsGlassesFallback ? "Usa anteojos" : "Sin anteojos";
  return compact ? (found.shortLabel ?? found.label) : found.label;
}

export function formatDailyScreenHours(
  hours: DailyScreenHours | undefined,
  compact = false,
): string | null {
  if (!hours) return null;
  const found = DAILY_SCREEN_HOURS_OPTIONS.find((opt) => opt.value === hours);
  if (!found) return null;
  return compact ? (found.shortLabel ?? found.label) : found.label;
}

export function formatPrimaryDevice(device: PrimaryScreenDevice | undefined): string | null {
  if (!device) return null;
  return PRIMARY_DEVICE_OPTIONS.find((opt) => opt.value === device)?.label ?? null;
}

export function formatEyeSymptoms(symptoms: EyeSymptom[] | undefined): string | null {
  if (!symptoms || symptoms.length === 0) return null;
  const labels = symptoms
    .map((s) => EYE_SYMPTOM_OPTIONS.find((opt) => opt.value === s)?.label)
    .filter((label): label is string => Boolean(label));
  return labels.length > 0 ? labels.join(", ") : null;
}

export function formatEyeDropsUsage(usage: EyeDropsUsage | undefined): string | null {
  if (!usage) return null;
  return EYE_DROPS_OPTIONS.find((opt) => opt.value === usage)?.label ?? null;
}
