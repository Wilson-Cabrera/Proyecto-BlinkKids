# 04 — Sistema de Diseño y Experiencia Pediátrica

## 1. Los 7 Pilares de Diseño de Blink Kids

Toda decisión visual, de interacción y de redacción debe responder a los 7 pilares definidos para el proyecto:

1. **Innovadora:** estética moderna y limpia, calibración inteligente con feedback visual en vivo y gráficos claros de línea temporal sincronizada.
2. **Sencilla:** una acción principal clara por pantalla, cero sobrecarga cognitiva, textos breves entendibles desde los 8 años y sin jerga médica en el flujo cotidiano.
3. **Interactiva:** respuestas visuales suaves y feedback háptico sutil (`expo-haptics`) en botones clave, progreso tangible durante las pruebas.
4. **Divertida:** tono cálido, fresco y motivador (calibración guiada amena y cierre positivo al completar una prueba), evitando estética "de bebé" para resultar atractiva también para adolescentes de 13 a 17 años.
5. **Confianza:** apariencia profesional de salud digital, transparencia explícita sobre privacidad (*"No grabamos video"*) y datos presentados con rigor para padres y oftalmólogos.
6. **Confort:** ergonomía visual real pensada para ojos sensibles o fatigados.
7. **Salud:** paleta equilibrada y hábitos visuales positivos integrados en la experiencia.

---

## 2. Ergonomía Visual Pediátrica (Confort + Salud)

Dado que los usuarios pueden presentar sequedad ocular, fatiga visual o sensibilidad a la luz:
- **Sin blancos puros encandilantes:** usar superficies suaves descansadas (porcelana/hielo suave) en modo claro, y contraste alto y cómodo (WCAG AA/AAA) para textos y estímulos.
- **Cero saturación agresiva durante las pruebas:** el entorno alrededor del video o del *Visual Stability Test* debe ser calmo, neutro y libre de animaciones distractoras.
- **Tipografía y escalado:** respetar el tamaño dinámico del sistema (`allowFontScaling`), usar jerarquía limpia y evitar textos diminutos.
- **Zona cómoda de pulgar:** el botón *"Se ve borroso"* y las respuestas del test deben ser amplios (mínimo `56px` de altura) y ubicados en el tercio inferior para presionarlos sin desviar demasiado la mirada del estímulo.

---

## 3. Estrategia de Branding Desacoplada (Logo y Paleta en Avance)

El equipo cuenta con un **logo y una paleta de colores en proceso de definición final**. Para integrar la identidad definitiva más adelante **en minutos y sin refactorizar pantallas**:

- **Fuente única de verdad en `src/theme/`** (siguiendo `expo-design-system`):
  - `src/theme/colors.ts` — colores semánticos de plataforma + paleta de marca (`brandPalette` provisoria, reemplazable en un solo archivo).
  - `src/theme/spacing.ts` — grilla estricta de 4 puntos (`4, 8, 12, 16, 20, 24, 32, 48`).
  - `src/theme/typography.ts` — escala tipográfica nombrada (`largeTitle`, `title`, `headline`, `body`, `subhead`, `caption`).
  - `src/theme/radius.ts` — bordes redondeados suaves (`8, 12, 16, 24, 9999`) con `borderCurve: "continuous"`.
  - `src/theme/shadows.ts` — elevaciones sutiles (`boxShadow`).
  - `src/theme/motion.ts` — duraciones y curvas compartidas (`fast: 150ms`, `base: 250ms`, `slow: 400ms`).
- **Componente `<BrandLogo />` desacoplado:** todas las pantallas que muestren marca consumen este único componente; al recibir el SVG/PNG final se reemplaza allí.
- **Regla estricta:** prohibido hardcodear códigos hexadecimales, tamaños de fuente o márgenes arbitrarios dentro de pantallas.

### Paleta Provisoria (Placeholder de Confort Visual)
Mientras llega la paleta definitiva del cliente, usaremos tokens provisorios inspirados en salud visual y calma:
- **Acento primario (Salud / Confianza):** Teal clínico suave (`#0F9D9A`)
- **Acento secundario (Interactivo / Calma):** Azul cielo sereno (`#3B82F6`)
- **Superficie base (Confort):** Gris hielo muy suave (`#F5F8FA`)
- **Superficie elevada:** Blanco cálido suave (`#FCFDFE`)
- **Texto principal:** Azul pizarra profundo (`#142433`)
- **Estados semánticos:** Éxito menta (`#16A34A`), Aviso ámbar suave (`#D97706`), Alerta coral suave (`#DC2626`)

---

## 4. Principios de UI Nativa (Evitar "Native Slop")

- Usar iconografía nativa limpia (SF Symbols en iOS / Material Icons en Android), nunca emojis como íconos de navegación o botones.
- Usar navegación y controles nativos (`expo-router`, sheets nativos, listas agrupadas limpias) en lugar de encerrar cada fila en una tarjeta con sombra.
- Separar visualmente la **experiencia cotidiana (Inicio + Pruebas + Resumen amigable)** de la **vista clínica avanzada (Detalle técnico + Exportación + Ajustes de Investigación)** para mantener la interfaz siempre sencilla.
