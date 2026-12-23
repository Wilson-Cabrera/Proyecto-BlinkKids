# 02 — Arquitectura y Modelo de Datos

## 1. Decisiones de Stack

| Capa | Tecnología | Justificación |
| :--- | :--- | :--- |
| **App Móvil** | React Native + Expo (`expo-dev-client`) + TypeScript | Un único código base para Android e iOS; compatible con compilación de iOS en nube (EAS Build) desde Windows y local con Xcode al incorporar Mac. |
| **Navegación** | Expo Router | Enrutamiento basado en archivos bajo `src/app/` con soporte nativo para stacks, tabs y modales/sheets. |
| **Cámara en tiempo real** | `react-native-vision-camera` | Acceso nativo a 30–60 FPS con *Frame Processors* sin cuello de botella en el hilo de JavaScript. |
| **Visión por Computadora** | MediaPipe Face Landmarker (on-device) | Mismo modelo matemático en Android e iOS (consistencia científica), 100% offline, 478 landmarks + blendshapes oculares continuos (`eyeBlinkLeft`, `eyeBlinkRight`). |
| **Estímulo de video** | `expo-video` | Reproducción local controlada de videos cortos sin anuncios ni dependencia de internet. |
| **Base de datos local** | `expo-sqlite` | Persistencia relacional profesional, instantánea y 100% offline. |
| **Exportación** | `expo-file-system` + `expo-sharing` | Generación y envío directo de CSV y JSON desde Android e iOS. |
| **Animaciones / Haptics** | Reanimated + Gesture Handler + `expo-haptics` | Fluidez a 60 FPS en hilo nativo y feedback táctil amigable para niños. |

---

## 2. Estructura de Carpetas Planificada

Alineada con las guías oficiales de `expo-project-structure` y separando el **núcleo científico puro (`src/core/`)** para facilitar su reutilización en la futura versión web:

```text
├── assets/                     # Videos controlados, íconos, fuentes y logo (reemplazable)
├── docs/                       # Documentación funcional, técnica y de diseño
├── modules/                    # Módulo nativo / plugin de MediaPipe (Swift + Kotlin) si se requiere
├── src/
│   ├── app/                    # Rutas de Expo Router EXCLUSIVAMENTE (sin lógica pesada)
│   │   ├── _layout.tsx
│   │   ├── (tabs)/             # Navegación principal (Inicio, Historial, Ajustes)
│   │   ├── test/               # Flujos de Calibración, Parpadeo y Visual Stability Test
│   │   └── session/[id].tsx    # Detalle de resultados y exportación
│   ├── core/                   # NÚCLEO CIENTÍFICO PURO (TypeScript sin dependencias móviles)
│   │   ├── blink/              # Detector de parpadeos, umbrales, duración, completos/incompletos
│   │   ├── stability/          # Máquina de estados y métricas del Visual Stability Test
│   │   ├── sync/               # Reloj monotónico y alineación de timeline en ms
│   │   └── export/             # Serializadores CSV (resumen y eventos) y JSON
│   ├── db/                     # Esquema expo-sqlite, migraciones y repositorios
│   ├── screens/                # Pantallas desacopladas de las rutas
│   ├── components/             # Primitivas UI reutilizables conectadas a tokens
│   ├── theme/                  # Fuente única de verdad visual (Design Tokens)
│   ├── hooks/                  # Hooks reutilizables (cámara, permisos, calibración)
│   └── utils/                  # Helpers generales + tests unitarios colocados al lado
├── app.config.ts
├── eas.json
└── package.json
```

> **Reutilización para la futura versión web:** Todo lo que viva dentro de `src/core/` (algoritmos de detección sobre señales `0..1`, cálculos de métricas y exportadores) será TypeScript puro, sin imports de `react-native` ni `expo`, y cubierto por tests unitarios.

---

## 3. Modelo de Datos (`expo-sqlite` — Preparado para Supabase)

Todas las tablas usan **UUID v4** (`TEXT PRIMARY KEY`), timestamps en ISO-8601 UTC (`created_at`, `updated_at`) y columna `synced_at` opcional para permitir una futura sincronización limpia con Postgres/Supabase sin migraciones destructivas.

### `profiles` (Pacientes / Perfiles locales)
| Columna | Tipo | Descripción |
| :--- | :--- | :--- |
| `id` | `TEXT PK` | UUID v4 |
| `code` | `TEXT NOT NULL` | Alias o código anónimo (ej. `BK-001` o nombre corto en uso familiar) |
| `age_years` | `INTEGER NOT NULL` | Edad (8–17) |
| `sex` | `TEXT` | Opcional (`F`, `M`, `other`, `unspecified`) |
| `wears_glasses` | `INTEGER` | `0` o `1` (contexto clínico importante) |
| `notes` | `TEXT` | Notas clínicas opcionales |
| `created_at` | `TEXT NOT NULL` | ISO-8601 |
| `updated_at` | `TEXT NOT NULL` | ISO-8601 |

### `sessions` (Sesiones de evaluación — extensible a Fase 2+)
| Columna | Tipo | Descripción |
| :--- | :--- | :--- |
| `id` | `TEXT PK` | UUID v4 |
| `profile_id` | `TEXT FK` | Referencia a `profiles.id` |
| `session_type` | `TEXT NOT NULL` | `blink_analysis` \| `visual_stability` *(futuro: `symptom_survey`, `blink_training`)* |
| `stimulus_id` | `TEXT` | Identificador del video o estímulo visual utilizado |
| `planned_duration_ms` | `INTEGER NOT NULL` | Duración configurada (ej. 120000 ms) |
| `actual_duration_ms` | `INTEGER NOT NULL` | Duración real completada |
| `started_at` | `TEXT NOT NULL` | ISO-8601 de inicio |
| `ended_at` | `TEXT NOT NULL` | ISO-8601 de fin |
| `device_platform` | `TEXT NOT NULL` | `android` \| `ios` |
| `device_model` | `TEXT` | Modelo del teléfono |
| `avg_fps` | `REAL` | FPS promedio efectivos durante el análisis |
| `tracking_valid_ratio` | `REAL` | Proporción (`0..1`) de frames con rostro detectado |
| `calibration_json` | `TEXT` | Baseline individual y umbrales usados en la sesión |
| `summary_json` | `TEXT NOT NULL` | Snapshot de métricas calculadas (acceso rápido en UI y exportación) |
| `synced_at` | `TEXT` | Reservado para futura sincronización nube |

### `blink_events` (Cada parpadeo detectado por la cámara)
| Columna | Tipo | Descripción |
| :--- | :--- | :--- |
| `id` | `TEXT PK` | UUID v4 |
| `session_id` | `TEXT FK` | Referencia a `sessions.id` |
| `seq_index` | `INTEGER NOT NULL` | Número correlativo del parpadeo en la sesión |
| `start_ms` | `INTEGER NOT NULL` | Inicio relativo al comienzo de la sesión (`t = 0`) |
| `peak_ms` | `INTEGER NOT NULL` | Instante de máximo cierre |
| `end_ms` | `INTEGER NOT NULL` | Fin del parpadeo |
| `duration_ms` | `INTEGER NOT NULL` | `end_ms - start_ms` |
| `peak_closure_left` | `REAL NOT NULL` | Valor máximo de cierre ojo izquierdo (`0..1`) |
| `peak_closure_right` | `REAL NOT NULL` | Valor máximo de cierre ojo derecho (`0..1`) |
| `peak_closure_mean` | `REAL NOT NULL` | Promedio binocular (`0..1`) |
| `classification` | `TEXT NOT NULL` | `complete` \| `incomplete` |

### `stability_episodes` (Episodios del *Blink Kids Visual Stability Test*)
| Columna | Tipo | Descripción |
| :--- | :--- | :--- |
| `id` | `TEXT PK` | UUID v4 |
| `session_id` | `TEXT FK` | Referencia a `sessions.id` |
| `episode_index` | `INTEGER NOT NULL` | Número de episodio (`1, 2, 3...`) |
| `blur_reported_ms` | `INTEGER NOT NULL` | Momento en que el niño presionó *"Se ve borroso"* |
| `blink_prompt_shown_ms` | `INTEGER NOT NULL` | Momento en que apareció la indicación de parpadear |
| `linked_blink_event_id` | `TEXT FK` | Parpadeo real detectado por cámara asociado al episodio (nullable si no se detectó) |
| `recovery_reported_ms` | `INTEGER NOT NULL` | Momento en que el niño respondió sobre su nitidez |
| `recovered_clarity` | `INTEGER NOT NULL` | `1` (recuperó nitidez) \| `0` (sigue borroso) |
| `subjective_recovery_ms` | `INTEGER NOT NULL` | Tiempo de recuperación subjetiva tras la solicitud/parpadeo |

---

## 4. Formatos de Exportación

1. **`blinkkids_resumen_sesiones.csv`** (una fila por sesión):
   - Identificadores (`session_id`, `profile_code`, `age_years`, `wears_glasses`, `session_type`, `started_at`, `device_platform`, `avg_fps`, `tracking_valid_ratio`).
   - Métricas de parpadeo (`total_blinks`, `blinks_per_min`, `complete_blinks`, `incomplete_blinks`, `complete_pct`, `incomplete_pct`, `mean_duration_ms`, `median_duration_ms`).
   - Métricas de visión fluctuante (`time_to_first_blur_ms`, `blur_episodes_count`, `mean_recovery_ms`, `improved_after_blink_pct`).
2. **`blinkkids_timeline_<session_id>.csv`** (eventos sincronizados ordenados por `timestamp_ms`):
   - Unifica en una sola línea temporal los eventos `blink_complete`, `blink_incomplete`, `blur_reported`, `blink_prompt`, `clarity_recovered` y `clarity_not_recovered`.
3. **`blinkkids_sesion_<session_id>.json`**:
   - Paquete estructurado completo (perfil anónimo, calibración, resumen, `blink_events` y `stability_episodes`) para análisis programático en Python/R o futura ingesta web.

---

## 5. Estrategia de Desarrollo y Compilación (Entorno Windows → Futuro Mac)

- **Etapa actual (Windows):** compilación y prueba diaria en dispositivo **Android físico** vía cable USB (`expo run:android` / Development Build).
- **Validación iOS:**
  - Con **Mac (Xcode):** compilación e instalación directa gratuita en iPhone físico para pruebas internas.
  - Con **EAS Build (nube):** generación de builds `.ipa` para TestFlight / App Store cuando el cliente active su cuenta Apple Developer.
