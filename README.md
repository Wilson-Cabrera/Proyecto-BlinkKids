# Blink Kids

Aplicación móvil (Android e iOS) diseñada desde la **oftalmología pediátrica** para niños y adolescentes de **8 a 17 años**, pensada tanto para el **uso cotidiano en casa** (junto a padres/tutores) como para el **uso clínico y de investigación**.

Blink Kids permite evaluar la dinámica del parpadeo y la percepción de visión fluctuante durante tareas visuales en pantallas, sincronizando los eventos subjetivos del paciente con el análisis en tiempo real de la cámara frontal.

---

## Alcance del MVP (Fase 1)

1. **Análisis del Parpadeo (Cámara Frontal en tiempo real):**
   - Conteo y frecuencia de parpadeo durante una tarea visual controlada.
   - Duración aproximada de cada parpadeo (en milisegundos).
   - Clasificación de **parpadeos completos vs. incompletos**.
   - Calibración inicial amigable y control de calidad de señal.
2. **Blink Kids Visual Stability Test (Visión Fluctuante):**
   - Evaluación interactiva de percepción de borrosidad transitoria y recuperación tras el parpadeo.
   - Registro de: tiempo hasta primera borrosidad, cantidad de episodios, tiempo de recuperación subjetiva y porcentaje de episodios que mejoran tras parpadear.
   - **Sincronización temporal en milisegundos** entre los eventos de la prueba y la cámara frontal.
3. **Resultados y Exportación:**
   - Vista clara y amigable para familias + vista clínica detallada.
   - Exportación local en **CSV** (resumen + timeline de eventos) y **JSON** lista para análisis en Excel, R o SPSS.

### Roadmap Futuro (Fase 2+)
- Cuestionario de síntomas de sequedad ocular y fatiga visual adaptado a niños.
- Módulo de entrenamiento del parpadeo.
- Registro y seguimiento longitudinal.
- Sincronización opcional en la nube (**Supabase**) para vincular con la futura **versión web** (desarrollada aparte).

---

## Stack Tecnológico

- **Framework móvil:** React Native + Expo (Development Builds / `expo-dev-client`) + TypeScript
- **Navegación:** Expo Router
- **Cámara y Visión por Computadora (on-device):** `react-native-vision-camera` + MediaPipe Face Landmarker (Android e iOS, 100% offline, sin grabación de video)
- **Persistencia Local:** `expo-sqlite` (Local-First con UUIDs y esquema preparado para futura sincronización con Postgres/Supabase)
- **Exportación:** `expo-file-system` + `expo-sharing` (CSV / JSON)
- **Compilación multiplataforma:** Local Android desde Windows + EAS Build (nube) o Xcode (Mac) para iOS

---

## Documentación del Proyecto

- [01 — Briefing y Alcance](docs/01-briefing-y-alcance.md)
- [02 — Arquitectura y Modelo de Datos](docs/02-arquitectura-y-datos.md)
- [03 — Protocolo de Medición y Sincronización](docs/03-protocolo-medicion.md)
- [04 — Sistema de Diseño y Experiencia Pediátrica](docs/04-sistema-diseno.md)

---

## Privacidad Pediátrica

El análisis facial se ejecuta **100% en memoria dentro del dispositivo**. Blink Kids **nunca graba, almacena ni transmite videos ni fotografías del rostro** de los menores; únicamente persiste métricas numéricas y marcas temporales asociadas a un perfil local o código anónimo.
