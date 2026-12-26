import { Directory, File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Share } from "react-native";
import {
  buildClinicalReportHtml,
  type SessionRecord,
  serializeSessionJson,
  serializeSessionsSummaryCsv,
  serializeSessionTimelineCsv,
} from "@/core";

function sanitizeSlug(input: string): string {
  const cleaned = input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "sesion";
}

function formatDateTag(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "fecha";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${y}${m}${day}-${hh}${mm}`;
}

function shortId(id: string): string {
  return id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8) || "id";
}

async function writeAndShareTextFile(options: {
  filename: string;
  content: string;
  mimeType: string;
  uti: string;
  dialogTitle: string;
}): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error("La función de compartir archivos no está disponible en este dispositivo.");
  }

  const exportsDir = new Directory(Paths.cache, "exports");
  if (!exportsDir.exists) {
    exportsDir.create({ intermediates: true, idempotent: true });
  }

  const file = new File(exportsDir, options.filename);
  file.create({ overwrite: true, intermediates: true });
  await file.write(options.content);

  await Sharing.shareAsync(file.uri, {
    mimeType: options.mimeType,
    UTI: options.uti,
    dialogTitle: options.dialogTitle,
  });
}

export async function shareSessionPdfReport(session: SessionRecord): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error("La función de compartir archivos no está disponible en este dispositivo.");
  }

  const html = buildClinicalReportHtml(session);
  let printedUri: string;
  try {
    const result = await Print.printToFileAsync({
      html,
      base64: false,
    });
    printedUri = result.uri;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (/ExpoPrint|native module|cannot find/i.test(rawMsg)) {
      throw new Error(
        "El módulo nativo de PDF (expo-print) requiere recompilar una sola vez el Development Build (.apk).",
      );
    }
    throw err;
  }

  const exportsDir = new Directory(Paths.cache, "exports");
  if (!exportsDir.exists) {
    exportsDir.create({ intermediates: true, idempotent: true });
  }

  const slug = sanitizeSlug(session.profileCode);
  const dateTag = formatDateTag(session.startedAtIso);
  const filename = `blinkkids_informe_${slug}_${dateTag}_${shortId(session.id)}.pdf`;
  const targetFile = new File(exportsDir, filename);

  let shareUri = printedUri;
  try {
    if (targetFile.exists) {
      targetFile.delete();
    }
    const sourceFile = new File(printedUri);
    await sourceFile.copy(targetFile);
    shareUri = targetFile.uri;
    try {
      sourceFile.delete();
    } catch {
      // Ignore temp cleanup failures
    }
  } catch {
    // Fall back to the original temp PDF URI if rename/copy fails
    shareUri = printedUri;
  }

  await Sharing.shareAsync(shareUri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
    dialogTitle: "Compartir informe clínico (PDF)",
  });
}

export async function shareSessionSummaryCsv(session: SessionRecord): Promise<void> {
  const slug = sanitizeSlug(session.profileCode);
  const dateTag = formatDateTag(session.startedAtIso);
  const filename = `blinkkids_resumen_${slug}_${dateTag}_${shortId(session.id)}.csv`;
  const content = serializeSessionsSummaryCsv([session]);

  await writeAndShareTextFile({
    filename,
    content,
    mimeType: "text/csv",
    uti: "public.comma-separated-values-text",
    dialogTitle: "Exportar resumen de sesión (CSV)",
  });
}

export async function shareSessionTimelineCsv(session: SessionRecord): Promise<void> {
  const slug = sanitizeSlug(session.profileCode);
  const dateTag = formatDateTag(session.startedAtIso);
  const filename = `blinkkids_timeline_${slug}_${dateTag}_${shortId(session.id)}.csv`;
  const content = serializeSessionTimelineCsv(session);

  await writeAndShareTextFile({
    filename,
    content,
    mimeType: "text/csv",
    uti: "public.comma-separated-values-text",
    dialogTitle: "Exportar línea temporal sincronizada (CSV)",
  });
}

export async function shareSessionJson(session: SessionRecord): Promise<void> {
  const slug = sanitizeSlug(session.profileCode);
  const dateTag = formatDateTag(session.startedAtIso);
  const filename = `blinkkids_sesion_${slug}_${dateTag}_${shortId(session.id)}.json`;
  const content = serializeSessionJson(session);

  await writeAndShareTextFile({
    filename,
    content,
    mimeType: "application/json",
    uti: "public.json",
    dialogTitle: "Exportar sesión completa (JSON)",
  });
}

export async function shareSessionsBulkSummaryCsv(
  sessions: SessionRecord[],
  scopeLabel = "todas",
): Promise<void> {
  if (sessions.length === 0) {
    throw new Error("No hay sesiones para exportar.");
  }

  const slug = sanitizeSlug(scopeLabel);
  const nowTag = formatDateTag(new Date().toISOString());
  const filename = `blinkkids_resumen_sesiones_${slug}_${nowTag}.csv`;
  const content = serializeSessionsSummaryCsv(sessions);

  await writeAndShareTextFile({
    filename,
    content,
    mimeType: "text/csv",
    uti: "public.comma-separated-values-text",
    dialogTitle: "Exportar resumen de sesiones (CSV)",
  });
}

function formatFriendlyDuration(ms: number | null): string {
  if (ms === null) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

export async function shareFriendlySessionReport(session: SessionRecord): Promise<void> {
  const typeLabel =
    session.sessionType === "visual_stability"
      ? "Visual Stability Test (Visión Fluctuante)"
      : "Análisis del Parpadeo";
  const dateStr = new Date(session.startedAtIso).toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const durationSec = Math.round(session.actualDurationMs / 1000);
  const b = session.blinkSummary;
  const st = session.stabilitySummary;

  const lines: string[] = [
    `Blink Kids — ${typeLabel}`,
    `Perfil: ${session.profileCode} (${session.profileAgeYears} años${session.profileWearsGlasses ? ", usa anteojos" : ""})`,
    `Fecha: ${dateStr} · Duración: ${durationSec} s`,
    "",
    "Parpadeo (cámara frontal on-device):",
    `• Total: ${b.totalBlinks} parpadeos (${b.blinksPerMin.toFixed(1)} parp./min)`,
    `• Completos: ${b.completeBlinks} (${Math.round(b.completePct)}%)`,
    `• Incompletos: ${b.incompleteBlinks} (${Math.round(b.incompletePct)}%)`,
    `• Duración media: ${b.meanDurationMs !== null ? `${b.meanDurationMs} ms` : "—"}`,
    `• Calidad de seguimiento facial: ${Math.round(b.trackingValidRatio * 100)}%${b.lowQualityWarning ? " (señal baja)" : ""}`,
  ];

  if (session.sessionType === "visual_stability" && st) {
    lines.push("", "Estabilidad visual (visión fluctuante):");
    if (st.episodesCount === 0) {
      lines.push("• No se reportaron episodios de visión borrosa durante la prueba.");
    } else {
      lines.push(
        `• Episodios reportados: ${st.episodesCount}`,
        `• Tiempo hasta 1ª borrosidad: ${formatFriendlyDuration(st.timeToFirstBlurMs)}`,
        `• Mejoraron tras parpadear: ${st.improvedEpisodesCount}/${st.episodesCount} (${Math.round(st.improvedAfterBlinkPct ?? 0)}%)`,
        `• Recuperación subjetiva media: ${formatFriendlyDuration(st.meanRecoveryMs)}`,
      );
    }
  }

  lines.push(
    "",
    "Generado con Blink Kids (análisis 100% local sin grabación de video).",
  );

  await Share.share({
    title: `Blink Kids — ${session.profileCode}`,
    message: lines.join("\n"),
  });
}
