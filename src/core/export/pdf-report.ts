import {
  formatDailyScreenHours,
  formatEyeDropsUsage,
  formatEyeSymptoms,
  formatPrimaryDevice,
  formatVisionCorrection,
} from "../profile-context.ts";
import type { BlinkEvent, SessionRecord } from "../types.ts";

const STIMULUS_LABELS: Record<string, string> = {
  reading_discovery: "Lectura curiosa",
  calm_orbit: "Seguimiento visual",
  sharp_letters: "Letras de precisión",
  sharp_symbols: "Símbolos y figuras",
  sharp_reading: "Lectura sostenida",
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return date.toLocaleString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0) return `${secs} s`;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

function formatAxisClock(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function formatRelativeClock(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const rem = totalSec - mins * 60;
  return `${mins}:${rem < 10 ? "0" : ""}${rem.toFixed(1)}`;
}

function formatMsOrSec(ms: number | null): string {
  if (ms === null) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

function getMsSinceLastCompleteBlink(blinkEvents: BlinkEvent[], targetMs: number): number | null {
  let latestEndMs: number | null = null;
  for (const ev of blinkEvents) {
    if (ev.classification === "complete" && ev.endMs <= targetMs) {
      latestEndMs = ev.endMs;
    }
  }
  if (latestEndMs === null) return null;
  return Math.max(0, targetMs - latestEndMs);
}

function buildTimelineSvg(session: SessionRecord): string {
  const width = 680;
  const padX = 16;
  const plotW = width - padX * 2;
  const safeDuration = Math.max(1000, session.actualDurationMs);
  const showStability =
    session.sessionType === "visual_stability" || session.stabilityEpisodes.length > 0;

  const blinkTop = 18;
  const blinkH = 74;
  const blinkBottom = blinkTop + blinkH;
  const completeThresholdY = blinkBottom - Math.round(blinkH * session.calibration.thresholds.completeMinPeak);

  const stabilityTop = blinkBottom + 26;
  const stabilityH = 34;
  const stabilityMidY = stabilityTop + stabilityH / 2;

  const axisY = showStability ? stabilityTop + stabilityH + 18 : blinkBottom + 18;
  const totalHeight = axisY + 14;

  const xOf = (ms: number): number => {
    const ratio = Math.min(1, Math.max(0, ms / safeDuration));
    return Number((padX + ratio * plotW).toFixed(1));
  };

  const blinkBars = session.blinkEvents
    .map((ev) => {
      const x = xOf(ev.startMs);
      const h = Math.max(12, Math.min(blinkH - 2, Math.round(ev.peakClosureMean * blinkH)));
      const y = blinkBottom - h;
      const fill = ev.classification === "complete" ? "#16A34A" : "#D97706";
      return `<rect x="${(x - 2).toFixed(1)}" y="${y}" width="4" height="${h}" rx="1.5" fill="${fill}" />`;
    })
    .join("");

  const emptyBlinksText =
    session.blinkEvents.length === 0
      ? `<text x="${width / 2}" y="${blinkTop + blinkH / 2 + 4}" text-anchor="middle" font-size="11" fill="#64748B">Sin parpadeos registrados</text>`
      : "";

  let stabilityLayer = "";
  if (showStability) {
    const episodesSvg =
      session.stabilityEpisodes.length === 0
        ? `<text x="${width / 2}" y="${stabilityMidY + 4}" text-anchor="middle" font-size="11" fill="#64748B">Sin episodios de borrosidad reportados</text>`
        : session.stabilityEpisodes
            .map((ep) => {
              const x1 = xOf(ep.blurReportedMs);
              const x2 = xOf(ep.recoveryReportedMs);
              const spanW = Math.max(6, x2 - x1);
              const endColor = ep.recoveredClarity ? "#16A34A" : "#D97706";
              const spanBg = ep.recoveredClarity ? "#E8F8EE" : "#FEF4E6";
              return `
                <rect x="${x1}" y="${stabilityMidY - 7}" width="${spanW.toFixed(1)}" height="14" rx="7" fill="${spanBg}" stroke="${endColor}" stroke-width="1" />
                <circle cx="${x1}" cy="${stabilityMidY}" r="4.5" fill="#DC2626" />
                <circle cx="${x2}" cy="${stabilityMidY}" r="3.5" fill="${endColor}" />
              `;
            })
            .join("");

    stabilityLayer = `
      <text x="${padX}" y="${stabilityTop - 6}" font-size="10" font-weight="600" fill="#4A6074">Episodios de visión fluctuante (${session.stabilityEpisodes.length})</text>
      <rect x="${padX}" y="${stabilityTop}" width="${plotW}" height="${stabilityH}" rx="8" fill="#F5F8FA" stroke="#DCE6EE" stroke-width="1" />
      ${episodesSvg}
    `;
  }

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${totalHeight}" width="100%" style="display:block;max-width:100%;height:auto;">
      <text x="${padX}" y="12" font-size="10" font-weight="600" fill="#4A6074">Parpadeos detectados (${session.blinkEvents.length}) · Altura = cierre palpebral</text>
      <rect x="${padX}" y="${blinkTop}" width="${plotW}" height="${blinkH}" rx="8" fill="#F5F8FA" stroke="#DCE6EE" stroke-width="1" />
      <line x1="${padX}" y1="${completeThresholdY}" x2="${padX + plotW}" y2="${completeThresholdY}" stroke="#CBD5E1" stroke-width="1" stroke-dasharray="4 4" />
      <text x="${padX + plotW - 4}" y="${Math.max(blinkTop + 10, completeThresholdY - 3)}" text-anchor="end" font-size="8.5" fill="#64748B">Umbral completo (${Math.round(session.calibration.thresholds.completeMinPeak * 100)}%)</text>
      ${blinkBars}
      ${emptyBlinksText}
      ${stabilityLayer}
      <text x="${padX}" y="${axisY}" font-size="9.5" fill="#64748B">0:00</text>
      <text x="${width / 2}" y="${axisY}" text-anchor="middle" font-size="9.5" fill="#64748B">${formatAxisClock(Math.round(safeDuration / 2))}</text>
      <text x="${padX + plotW}" y="${axisY}" text-anchor="end" font-size="9.5" fill="#64748B">${formatAxisClock(safeDuration)}</text>
    </svg>
  `;
}

/**
 * Generates a self-contained, print-ready A4 clinical HTML document (with embedded vector SVG timeline)
 * for PDF export via expo-print or browser printing.
 */
export function buildClinicalReportHtml(session: SessionRecord): string {
  const isStability = session.sessionType === "visual_stability";
  const typeLabel = isStability
    ? "Visual Stability Test (Visión Fluctuante)"
    : "Análisis del Parpadeo";
  const stimulusLabel = STIMULUS_LABELS[session.stimulusId] ?? session.stimulusId;
  const b = session.blinkSummary;
  const st = session.stabilitySummary;
  const trackingPct = Math.round(b.trackingValidRatio * 100);
  const shortSessionId = session.id.slice(0, 8).toUpperCase();
  const deviceLabel = session.deviceModel
    ? `${session.devicePlatform} · ${session.deviceModel}`
    : session.devicePlatform;
  const correctionLabel = formatVisionCorrection(
    session.profileVisionCorrection,
    session.profileWearsGlasses,
    false,
  );
  const screenHoursLabel = formatDailyScreenHours(session.profileDailyScreenHours, false);
  const primaryDeviceLabel = formatPrimaryDevice(session.profilePrimaryDevice);
  const symptomsLabel = formatEyeSymptoms(session.profileEyeSymptoms);
  const eyeDropsLabel = formatEyeDropsUsage(session.profileEyeDropsUsage);

  const contextItems = [
    screenHoursLabel
      ? `<div class="context-item"><span class="context-key">Pantallas/día:</span> <span class="context-val">${escapeHtml(screenHoursLabel)}</span></div>`
      : "",
    primaryDeviceLabel
      ? `<div class="context-item"><span class="context-key">Pantalla principal:</span> <span class="context-val">${escapeHtml(primaryDeviceLabel)}</span></div>`
      : "",
    eyeDropsLabel
      ? `<div class="context-item"><span class="context-key">Gotas / tratamiento:</span> <span class="context-val">${escapeHtml(eyeDropsLabel)}</span></div>`
      : "",
    symptomsLabel
      ? `<div class="context-item context-item-wide"><span class="context-key">Molestias habituales:</span> <span class="context-val">${escapeHtml(symptomsLabel)}</span></div>`
      : "",
  ].filter(Boolean);

  const profileContextBlock =
    contextItems.length > 0
      ? `<div class="context-strip">${contextItems.join("")}</div>`
      : "";

  const qualityBanner = b.lowQualityWarning
    ? `<div class="banner banner-warn">
         <strong>Aviso de calidad de señal:</strong> el seguimiento facial fue válido durante el ${trackingPct}% de la sesión (umbral recomendado ≥ 70%). Se sugiere interpretar con cautela o repetir en mejores condiciones de luz y encuadre.
       </div>`
    : `<div class="banner banner-ok">
         <strong>Señal facial válida:</strong> seguimiento estable durante el ${trackingPct}% de la sesión (${formatDuration(b.trackedDurationMs)} efectivos a ${session.avgFps.toFixed(1)} FPS).
       </div>`;

  const stabilitySection =
    isStability && st
      ? `
      <section class="section">
        <h2>Estabilidad Visual (Visión Fluctuante)</h2>
        ${
          st.episodesCount === 0
            ? `<div class="banner banner-ok">El paciente no reportó episodios de visión borrosa durante toda la evaluación.</div>`
            : `
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-val accent-blue">${st.episodesCount}</div>
              <div class="kpi-label">Episodios reportados</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-val">${formatMsOrSec(st.timeToFirstBlurMs)}</div>
              <div class="kpi-label">Tiempo hasta 1ª borrosidad</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-val accent-green">${st.improvedEpisodesCount}/${st.episodesCount} (${Math.round(st.improvedAfterBlinkPct ?? 0)}%)</div>
              <div class="kpi-label">Mejoraron tras parpadear</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-val accent-teal">${formatMsOrSec(st.meanRecoveryMs)}</div>
              <div class="kpi-label">Recuperación media (mediana: ${formatMsOrSec(st.medianRecoveryMs)})</div>
            </div>
          </div>

          <table class="data-table">
            <thead>
              <tr>
                <th>Ep.</th>
                <th>Borrosidad</th>
                <th>Desde últ. parpadeo completo</th>
                <th>Parpadeo vinculado (cámara)</th>
                <th>Resultado</th>
                <th>Recuperación</th>
              </tr>
            </thead>
            <tbody>
              ${session.stabilityEpisodes
                .map((ep) => {
                  const sinceComplete = getMsSinceLastCompleteBlink(
                    session.blinkEvents,
                    ep.blurReportedMs,
                  );
                  const linkedText =
                    ep.linkedBlinkClassification === "complete"
                      ? "Completo"
                      : ep.linkedBlinkClassification === "incomplete"
                        ? "Incompleto"
                        : "Sin vincular";
                  const resultBadge = ep.recoveredClarity
                    ? `<span class="pill pill-ok">Recuperó nitidez</span>`
                    : `<span class="pill pill-warn">Siguió borroso</span>`;
                  return `
                    <tr>
                      <td>#${ep.episodeIndex}</td>
                      <td>${formatRelativeClock(ep.blurReportedMs)}</td>
                      <td>${sinceComplete !== null ? formatMsOrSec(sinceComplete) : "Ninguno previo"}</td>
                      <td>${linkedText}</td>
                      <td>${resultBadge}</td>
                      <td>${formatMsOrSec(ep.subjectiveRecoveryMs)}</td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        `
        }
      </section>
    `
      : "";

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Blink Kids — Informe Clínico (${escapeHtml(session.profileCode)})</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #091E64;
      background: #FFFFFF;
      font-size: 12px;
      line-height: 1.45;
    }
    .page {
      max-width: 760px;
      margin: 0 auto;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #174FF8;
      padding-bottom: 12px;
      margin-bottom: 14px;
      gap: 16px;
    }
    .brand-block {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .brand-title {
      font-size: 20px;
      font-weight: 800;
      color: #091E64;
      letter-spacing: -0.3px;
      margin: 0;
    }
    .brand-sub {
      font-size: 11px;
      color: #465685;
      margin: 2px 0 0;
    }
    .header-meta {
      text-align: right;
    }
    .type-pill {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      background: ${isStability ? "#EFE8FF" : "#E6EDFF"};
      color: ${isStability ? "#682BED" : "#174FF8"};
      margin-bottom: 4px;
    }
    .meta-line {
      font-size: 10.5px;
      color: #4A6074;
    }
    .patient-strip {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      background: #F5F8FA;
      border: 1px solid #DCE6EE;
      border-radius: 10px;
      padding: 10px 12px;
      margin-bottom: 12px;
    }
    .patient-cell-label {
      font-size: 9.5px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: #64748B;
      margin-bottom: 2px;
    }
    .patient-cell-val {
      font-size: 12px;
      font-weight: 700;
      color: #142433;
    }
    .context-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 16px;
      background: #FCFDFE;
      border: 1px solid #DCE6EE;
      border-radius: 10px;
      padding: 8px 12px;
      margin-bottom: 12px;
      font-size: 10.5px;
    }
    .context-item {
      color: #142433;
    }
    .context-item-wide {
      flex-basis: 100%;
    }
    .context-key {
      color: #64748B;
      font-weight: 600;
    }
    .context-val {
      color: #142433;
      font-weight: 600;
    }
    .banner {
      padding: 8px 12px;
      border-radius: 8px;
      font-size: 11px;
      margin-bottom: 14px;
    }
    .banner-ok {
      background: #E8F8EE;
      color: #15803D;
      border: 1px solid #BBF7D0;
    }
    .banner-warn {
      background: #FEF4E6;
      color: #B45309;
      border: 1px solid #FDE68A;
    }
    .section {
      margin-bottom: 14px;
      page-break-inside: avoid;
    }
    h2 {
      font-size: 13px;
      font-weight: 700;
      color: #142433;
      margin: 0 0 8px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 10px;
    }
    .kpi-card {
      background: #FCFDFE;
      border: 1px solid #DCE6EE;
      border-radius: 10px;
      padding: 10px 8px;
      text-align: center;
    }
    .kpi-val {
      font-size: 16px;
      font-weight: 800;
      color: #142433;
    }
    .kpi-label {
      font-size: 10px;
      color: #4A6074;
      margin-top: 3px;
    }
    .accent-teal { color: #174FF8; }
    .accent-blue { color: #682BED; }
    .accent-green { color: #16A34A; }
    .accent-amber { color: #D97706; }
    .chart-box {
      border: 1px solid #DCE6EE;
      border-radius: 10px;
      padding: 10px 12px;
      background: #FCFDFE;
    }
    .legend {
      display: flex;
      gap: 16px;
      margin-top: 6px;
      font-size: 10px;
      color: #4A6074;
    }
    .legend-item {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      display: inline-block;
    }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
    }
    .data-table th {
      text-align: left;
      background: #F5F8FA;
      color: #4A6074;
      font-weight: 700;
      padding: 6px 8px;
      border-bottom: 1px solid #DCE6EE;
    }
    .data-table td {
      padding: 6px 8px;
      border-bottom: 1px solid #EDF2F7;
    }
    .pill {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
    }
    .pill-ok { background: #E8F8EE; color: #15803D; }
    .pill-warn { background: #FEF4E6; color: #B45309; }
    .tech-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 6px 18px;
      background: #F5F8FA;
      border: 1px solid #DCE6EE;
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 10.5px;
    }
    .tech-row {
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }
    .tech-key { color: #4A6074; }
    .tech-val { font-weight: 600; color: #142433; }
    .footer {
      margin-top: 14px;
      padding-top: 10px;
      border-top: 1px solid #DCE6EE;
      font-size: 9.5px;
      color: #64748B;
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }
  </style>
</head>
<body>
  <div class="page">
    <header class="header">
      <div class="brand-block">
        <svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 36 36">
          <rect width="36" height="36" rx="10" fill="#091E64" />
          <path d="M6 18 C10 11, 26 11, 30 18 C26 25, 10 25, 6 18 Z" fill="none" stroke="#23D4FC" stroke-width="2.6" stroke-linejoin="round" />
          <circle cx="18" cy="18" r="4.5" fill="#23D4FC" />
        </svg>
        <div>
          <h1 class="brand-title">Blink Kids</h1>
          <p class="brand-sub">Informe de Evaluación de Dinámica del Parpadeo y Superficie Ocular</p>
        </div>
      </div>
      <div class="header-meta">
        <div class="type-pill">${escapeHtml(typeLabel)}</div>
        <div class="meta-line">Fecha: ${escapeHtml(formatDateTime(session.startedAtIso))}</div>
        <div class="meta-line">Ref. sesión: ${escapeHtml(shortSessionId)}</div>
      </div>
    </header>

    <div class="patient-strip">
      <div>
        <div class="patient-cell-label">Nombre / Perfil</div>
        <div class="patient-cell-val">${escapeHtml(session.profileCode)}</div>
      </div>
      <div>
        <div class="patient-cell-label">Edad · Corrección visual</div>
        <div class="patient-cell-val">${session.profileAgeYears} años · ${escapeHtml(correctionLabel)}</div>
      </div>
      <div>
        <div class="patient-cell-label">Duración · Estímulo</div>
        <div class="patient-cell-val">${formatDuration(session.actualDurationMs)} · ${escapeHtml(stimulusLabel)}</div>
      </div>
      <div>
        <div class="patient-cell-label">Dispositivo</div>
        <div class="patient-cell-val">${escapeHtml(deviceLabel)}</div>
      </div>
    </div>

    ${profileContextBlock}

    ${qualityBanner}

    <section class="section">
      <h2>Análisis del Parpadeo</h2>
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-val">${b.totalBlinks}</div>
          <div class="kpi-label">Parpadeos totales</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-val accent-teal">${b.blinksPerMin.toFixed(1)}</div>
          <div class="kpi-label">Parpadeos / minuto</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-val accent-green">${b.completeBlinks} (${Math.round(b.completePct)}%)</div>
          <div class="kpi-label">Parpadeos completos</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-val accent-amber">${b.incompleteBlinks} (${Math.round(b.incompletePct)}%)</div>
          <div class="kpi-label">Parpadeos incompletos</div>
        </div>
      </div>
    </section>

    ${stabilitySection}

    <section class="section">
      <h2>Línea Temporal Sincronizada</h2>
      <div class="chart-box">
        ${buildTimelineSvg(session)}
        <div class="legend">
          <span class="legend-item"><span class="dot" style="background:#16A34A;"></span>Parpadeo completo</span>
          <span class="legend-item"><span class="dot" style="background:#D97706;"></span>Parpadeo incompleto</span>
          ${isStability || session.stabilityEpisodes.length > 0 ? `<span class="legend-item"><span class="dot" style="background:#DC2626;"></span>Inicio de borrosidad</span>` : ""}
        </div>
      </div>
    </section>

    <section class="section">
      <h2>Trazabilidad Técnica y Calibración</h2>
      <div class="tech-grid">
        <div class="tech-row"><span class="tech-key">Duración media / mediana</span><span class="tech-val">${b.meanDurationMs ?? "—"} ms / ${b.medianDurationMs ?? "—"} ms</span></div>
        <div class="tech-row"><span class="tech-key">Cierres prolongados (&gt; 1 s)</span><span class="tech-val">${b.prolongedClosuresCount}</span></div>
        <div class="tech-row"><span class="tech-key">Tracking facial válido</span><span class="tech-val">${trackingPct}% (${formatDuration(b.trackedDurationMs)})</span></div>
        <div class="tech-row"><span class="tech-key">FPS promedio efectivos</span><span class="tech-val">${session.avgFps.toFixed(1)} FPS</span></div>
        <div class="tech-row"><span class="tech-key">Baseline ojo abierto (I / D)</span><span class="tech-val">${session.calibration.baselineOpenLeft.toFixed(2)} / ${session.calibration.baselineOpenRight.toFixed(2)}</span></div>
        <div class="tech-row"><span class="tech-key">Baseline cierre completo (I / D)</span><span class="tech-val">${session.calibration.baselineClosedLeft.toFixed(2)} / ${session.calibration.baselineClosedRight.toFixed(2)}</span></div>
        <div class="tech-row"><span class="tech-key">Histéresis (inicio / fin)</span><span class="tech-val">${Math.round(session.calibration.thresholds.startThreshold * 100)}% / ${Math.round(session.calibration.thresholds.endThreshold * 100)}%</span></div>
        <div class="tech-row"><span class="tech-key">Umbral incompleto / completo</span><span class="tech-val">≥ ${Math.round(session.calibration.thresholds.incompleteMinPeak * 100)}% / ≥ ${Math.round(session.calibration.thresholds.completeMinPeak * 100)}%</span></div>
      </div>
    </section>

    <footer class="footer">
      <span><strong>Privacidad pediátrica:</strong> análisis ocular 100% en memoria sin grabación ni almacenamiento de videos o fotografías.</span>
      <span>Herramienta de apoyo clínico; no sustituye el criterio ni el diagnóstico oftalmológico.</span>
    </footer>
  </div>
</body>
</html>`;
}
