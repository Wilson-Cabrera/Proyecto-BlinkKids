# 05 — Hitos y Estado del Proyecto

Registro vivo de los hitos alcanzados, decisiones de producto acordadas y próximos pasos de **Blink Kids**.

---

## Hitos Completados

### Hito 1 — Núcleo Científico, Motor Nativo Android y Base Local
- **Módulo nativo `blink-vision` (Android):** CameraX + MediaPipe Face Landmarker on-device (`face_landmarker.task`), blendshapes oculares en tiempo real, keep-awake de pantalla y reglas ProGuard para builds release/preview.
- **Algoritmos puros (`src/core/`):** calibración guiada (`BlinkCalibrator`), detección de parpadeos completos/incompletos con suavizado EMA y tolerancia a reflejos de anteojos (`BlinkDetector`), y motor del *Visual Stability Test* sincronizado en milisegundos (`VisualStabilityEngine`).
- **Persistencia local (`expo-sqlite`):** base relacional local-first con UUIDs v4, `updated_at` y `synced_at` preparados para futura nube.
- **Resultados y exportación:** detalle de sesión con línea temporal sincronizada, informe clínico A4 en **PDF** (`expo-print`) y exportación **CSV / JSON**.

### Hito 2 — Foco 100% Hogar/Familia y Contexto Visual del Perfil (29/12/2026)
- **Decisión de producto:** foco total del MVP en **uso en casa (familias: niños/adolescentes de 8–17 años + padres/tutores)**, acceso directo **sin cuenta ni login obligatorio**. Se pospone el modo consultorio/investigación dedicado para evaluar en fases futuras, manteniendo el rigor científico y el PDF listo para el oftalmólogo.
- **Migración SQLite `v2` (`add_profile_visual_context`):** incorporación retrocompatible de 5 variables de contexto visual en `profiles` (corrección visual detallada, horas diarias de pantalla, pantalla principal, molestias habituales y uso de gotas/lágrimas), reflejadas en perfiles, sesiones, PDF y CSV.
- **Decisión de respaldo de datos:** en la etapa de pruebas con familias se mantiene 100% local + PDFs compartidos; en **Fase 2+** se sumará la **cuenta opcional de adulto en Supabase** para sincronización automática multi-dispositivo y vínculo con la futura versión web.

### Hito 3 — Paleta Oficial de Marca, Inicio Orgánico y Flujo *Camera-First* (29/12/2026)
- **Paleta cromática oficial integrada (`src/theme/colors.ts`, `app.json`, `pdf-report.ts`):**
  - Azul Marino Profundo (`#091E64`), Azul Eléctrico (`#174FF8`), Violeta Intenso (`#682BED`) y Cyan Brillante (`#23D4FC`) con arquitectura de roles y soporte claro/oscuro.
- **Rediseño validado en Stitch (`Blink Kids Camera Launch Screens`):**
  - **Inicio (`Home`) limpio y aireado:** saludo + selector rápido de perfil en bottom sheet, las 2 evaluaciones arriba del pliegue diferenciadas por color oficial con botón directo **Abrir cámara**, y franja compacta de última sesión.
  - **Opción A — Apertura *Camera-First* a pantalla completa:** ambas pruebas (*Análisis del Parpadeo* y *Visual Stability Test*) abren la cámara frontal de inmediato con guía facial Cyan respirando en UI-thread, encuadre en vivo, dock flotante en Marino Profundo con botón **Empezar prueba** y hoja deslizable opcional para cambiar actividad/duración en 1 toque.
- **Verificación técnica:** `tsc --noEmit` sin errores y **16/16 tests unitarios** pasando.

### Hito 4 — Bienvenida Orgánica y Animada Conectada en 4 Pasos (29/12/2026)
- **Continuidad visual entre los 4 pasos (`src/screens/onboarding/index.tsx`):** transición de fondo interpolada en UI-thread (`interpolateColor`) de **Azul Marino Profundo (`#091E64`)** en Paso 1 a lienzo claro descansado (`#F6F8FC`) en Pasos 2–4, barra de progreso sincronizada (`Cyan #23D4FC` → `Azul Eléctrico #174FF8`), navegación por botón o *swipe* físico y respeto a *Reducir movimiento*.
- **Paso 1 (`organic-eye-hero.tsx`):** escena abierta sin cajas artificiales con ojo orgánico animado en Reanimated (parpadeo natural, micro-movimiento de iris, halo Cyan respirando y **parpadeo interactivo al tocarlo**).
- **Paso 2 (`interactive-blink-demo.tsx`):** demostración táctil real *borroso → parpadeo → nítido* por capas en UI-thread con botón **Probar parpadeo** en Violeta Intenso (`#682BED`) y una sola línea de privacidad (*Sin cuentas · Nunca grabamos video ni fotos*).
- **Pasos 3 y 4:** alta conversacional del primer perfil con píldora viva, stepper circular con micro-pulso de edad y chips tonales sin bordes wireframe (`profile-visual-context.tsx`).

---

## Próximos Hitos (En Curso / Siguientes)

1. **Hito 5 — Integración del Logo Oficial + Nuevo APK `preview`:**
   - Enchufar el logo oficial definitivo en `<BrandLogo />`, ícono de app y splash screen, y compilar un nuevo APK `preview` en EAS para validar todo el rediseño en dispositivo físico Android.
2. **Hito 6 — Motor Nativo iOS (`BlinkVisionView.swift`):**
   - Conectar `MediaPipeTasksVision` vía Xcode/SPM en macOS y validar paridad en iPhone físico.
3. **Fase 2+ (Post-MVP):**
   - **Cuenta opcional de adulto en Supabase** (respaldo y sincronización automática + futura versión web).
   - Cuestionario pediátrico de síntomas, entrenamiento del parpadeo y seguimiento longitudinal.
