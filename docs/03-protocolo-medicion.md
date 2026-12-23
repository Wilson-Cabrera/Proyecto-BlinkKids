# 03 — Protocolo de Medición y Sincronización

Este documento define las reglas matemáticas y operativas para que las mediciones de **Blink Kids** sean consistentes en **uso cotidiano en casa** y válidas para **análisis clínico e investigación**.

---

## 1. Preparación y Calibración Inicial (Pre-Test)

Como la aplicación se usará en casa (condiciones variables de luz y postura), cada sesión inicia con una verificación guiada y amigable de **5 a 8 segundos**:

1. **Chequeo de entorno y rostro en tiempo real:**
   - Rostro centrado dentro de la guía visual.
   - Distancia adecuada estimada por tamaño interocular en pantalla (evita que el niño esté demasiado lejos o pegado a la pantalla).
   - Iluminación suficiente y rostro estable (sin inclinación extrema).
   - Mensajes simples para el niño/padre: *"Acercate un poquito"*, *"Buscá un lugar con más luz"*, *"¡Perfecto! Quedate así"*.
2. **Calibración individual de apertura ocular:**
   - **Fase A (2 seg):** el niño mira al punto central con ojos abiertos normalmente → se calcula su línea base de ojo abierto (`baseline_open`).
   - **Fase B (3 parpadeos guiados):** se le pide hacer 3 parpadeos completos naturales → se registra su valor máximo de cierre individual (`baseline_closed`).
   - Esto permite **normalizar** la señal de cada niño a una escala individual de `0.0` (su ojo abierto normal) a `1.0` (su cierre completo real), reduciendo sesgos por anatomía palpebral o uso de anteojos.

---

## 2. Señal Ocular y Detección de Parpadeos

### 2.1 Adquisición de señal
- **Frecuencia objetivo:** 30 a 60 FPS en cámara frontal (mínimo aceptable para validez clínica: 24 FPS; se registra `avg_fps` real en cada sesión).
- **Fuente de señal:** MediaPipe Face Landmarker entregando por frame:
  - Blendshapes `eyeBlinkLeft` y `eyeBlinkRight` (`0.0` a `1.0`).
  - Landmarks del contorno palpebral para validación cruzada mediante **EAR (*Eye Aspect Ratio*)** cuando sea necesario.
- **Suavizado ligero:** filtro de mediana/EMA mínimo (ventana de 2–3 frames) para eliminar ruido puntual sin aplanar picos rápidos de parpadeos incompletos.

### 2.2 Máquina de estados de un parpadeo (Histéresis)
Para evitar falsos positivos y medir la duración con precisión:
- **Umbral de inicio (`T_start`):** la señal normalizada supera `0.20` (20% de cierre).
- **Pico del evento (`peak_closure`):** valor máximo alcanzado mientras permanece por encima del umbral de fin.
- **Umbral de cierre del evento (`T_end`):** la señal vuelve por debajo de `0.15` (15% de cierre).
- **Validación de duración fisiológica:**
  - Duración mínima: **`>= 50 ms`** (descarta ruido de 1 solo frame).
  - Duración máxima para parpadeo estándar: **`<= 1000 ms`** (cierres prolongados > 1 s se etiquetan aparte para no distorsionar el promedio de duración de parpadeo).

### 2.3 Clasificación: Completo vs. Incompleto
Sobre la señal normalizada individual (`0%` a `100%` de cierre):
- **Parpadeo Completo (`complete`):** `peak_closure >= 0.80` ($\ge 80\%$).
- **Parpadeo Incompleto (`incomplete`):** `0.25 <= peak_closure < 0.80` (entre $25\%$ y $79\%$).
- Eventos con pico `< 0.25` se descartan como micro-oscilaciones o ruido.

> **Configuración para investigación:** los umbrales (`0.80` y `0.25`) viven centralizados en `src/core/blink/config.ts` y pueden ajustarse desde *Ajustes de Investigación*, guardándose siempre en `calibration_json` de cada sesión para garantizar trazabilidad científica.

---

## 3. Protocolo del *Blink Kids Visual Stability Test*

### 3.1 Estímulo visual
- Estímulo de **alto contraste y bordes nítidos** (letras, símbolos o lectura breve adaptada por edad 8–12 / 13–17), sin movimientos bruscos ni desenfoques propios del contenido que confundan al niño.
- Duración por defecto: **2 minutos** (configurable: 1, 2, 3 o 5 minutos).

### 3.2 Secuencia de un episodio de visión fluctuante
Durante toda la prueba, la cámara frontal registra parpadeos de manera continua e ininterrumpida.

1. **Estado `OBSERVING` (Observando el estímulo):**
   - Botón grande y accesible en la zona inferior: **"Se ve borroso"**.
   - Si el niño lo presiona → se guarda `blur_reported_ms = now_ms()`.
   - Si es el episodio #1, `time_to_first_blur_ms = blur_reported_ms`.
2. **Estado `PROMPT_BLINK` (Solicitud de parpadeo):**
   - Aparece una tarjeta/indicador suave sin tapar del todo el estímulo: **"Ahora parpadeá"**.
   - Se guarda `blink_prompt_shown_ms = now_ms()`.
   - El sistema detecta automáticamente el siguiente parpadeo real registrado por cámara (ventana de espera ej. hasta 4–5 seg) y lo vincula como `linked_blink_event_id`, habilitando (o mostrando tras breve pausa) la pregunta de recuperación.
3. **Estado `AWAITING_RECOVERY` (Evaluación subjetiva de nitidez):**
   - Dos botones claros: **"Sí, veo nítido"** y **"Sigue borroso"**.
   - Al responder → se guarda `recovery_reported_ms = now_ms()` y `recovered_clarity` (`1` o `0`).
   - Cálculo de tiempo de recuperación subjetiva:
     - Principal (cuando hubo parpadeo detectado por cámara): `recovery_reported_ms - linked_blink.end_ms`.
     - Respaldo (si la cámara perdió brevemente el ojo): `recovery_reported_ms - blink_prompt_shown_ms`.
4. **Retorno automático a `OBSERVING`** hasta finalizar la sesión.

### 3.3 Métricas agregadas de la prueba
- **Tiempo hasta primera percepción de borrosidad:** `episode[0].blur_reported_ms` (o `null` si no reportó episodios).
- **Cantidad de episodios de visión fluctuante:** total de episodios registrados.
- **Tiempo de recuperación subjetiva promedio y mediano:** calculado sobre episodios con recuperación reportada.
- **Porcentaje de episodios que mejoran después de parpadear:** `(episodios con recovered_clarity == 1 / total episodios) * 100`.
- **Cruce objetivo vs. subjetivo (valor diferencial):** permite analizar cuántos segundos pasaron desde el último parpadeo completo antes de cada episodio de borrosidad, y si el parpadeo solicitado por la prueba fue completo o incompleto.

---

## 4. Reloj Único y Sincronización Temporal

- **Nunca usar `Date.now()` para medir intervalos:** el reloj del sistema puede sufrir saltos por NTP o cambios horarios.
- Al iniciar una sesión se fija `sessionOriginMs = performance.now()` (reloj monotónico de alta precisión) y se registra el timestamp de pared `started_at` (ISO-8601) únicamente como referencia de fecha/hora.
- Tanto los frames de cámara (`blink_events`) como las pulsaciones de UI (`stability_episodes`) convierten su marca temporal al mismo origen `t_rel_ms = Math.round(eventMonotonicMs - sessionOriginMs)`.
- Resultado: sincronización precisa al milisegundo en un único eje temporal.

---

## 5. Control de Calidad de Señal (Uso en Casa)

Para proteger la validez de los datos recopilados fuera del consultorio:
- Se calcula `tracking_valid_ratio = frames_con_rostro / frames_totales`.
- Si el rostro se pierde por más de 2 segundos durante una prueba, se muestra un aviso suave no intrusivo para reencuadrar y se marca el tramo como intervalo sin tracking (no se cuentan falsos "0 parpadeos" mientras no hay rostro visible; la frecuencia de parpadeo por minuto se calcula sobre el **tiempo efectivo con rostro rastreado**).
- Sesiones con `tracking_valid_ratio < 0.70` se marcan con una etiqueta de advertencia de calidad en la vista clínica y en el CSV exportado.
