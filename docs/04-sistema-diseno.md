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

## 3. Identidad Visual Oficial (Paleta Aprobada + Logo Pendiente)

La **paleta cromática oficial** definida por el departamento de marca ya está integrada en la fuente única de verdad (`src/theme/colors.ts`), manteniendo el componente `<BrandLogo />` desacoplado para enchufar el **logo oficial definitivo** en minutos apenas se entregue.

- **Fuente única de verdad en `src/theme/`** (siguiendo `expo-design-system`):
  - `src/theme/colors.ts` — paleta oficial de marca (`brandPalette` claro/oscuro) + tokens de cámara (`cameraHudColors`).
  - `src/theme/spacing.ts` — grilla estricta de 4 puntos (`4, 8, 12, 16, 20, 24, 32, 48`).
  - `src/theme/typography.ts` — escala tipográfica nombrada (`largeTitle`, `title`, `headline`, `body`, `subhead`, `caption`).
  - `src/theme/radius.ts` — bordes orgánicos (`8, 12, 16, 24, 30, 9999`) con `borderCurve: "continuous"`.
  - `src/theme/shadows.ts` — elevaciones sutiles (`boxShadow`).
  - `src/theme/motion.ts` — duraciones y curvas compartidas (`fast: 150ms`, `base: 250ms`, `slow: 400ms`).
- **Componente `<BrandLogo />` desacoplado:** todas las pantallas que muestren marca consumen este único componente; al recibir el SVG/PNG oficial se reemplaza allí.
- **Regla estricta:** prohibido hardcodear códigos hexadecimales, tamaños de fuente o márgenes arbitrarios dentro de pantallas.

### Paleta Cromática Oficial y Arquitectura de Roles

| Color oficial | HEX | CMYK | Rol semántico en la app |
| :--- | :--- | :--- | :--- |
| **Azul Marino Profundo** | `#091E64` | C100 M70 Y0 K60 | Ancla de marca, tinta principal de títulos/textos (reemplaza al negro puro), dock translúcido sobre cámara y base del modo oscuro. |
| **Azul Eléctrico** | `#174FF8` | C100 M70 Y0 K0 | Acción principal (`CTA`), selecciones activas e identidad visual del **Módulo 1 (Análisis del Parpadeo)**. |
| **Violeta Intenso** | `#682BED` | C75 M80 Y0 K0 | Acento interactivo secundario e identidad visual del **Módulo 2 (Visual Stability Test)**. |
| **Cyan Brillante** | `#23D4FC` | C100 M0 Y0 K0 | Chispa óptica **exclusiva sobre superficies oscuras o video en vivo** (óvalo vivo de encuadre facial, destello del ojo animado, detalle sobre Marino Profundo). Nunca como texto chico sobre blanco para proteger el contraste WCAG. |

**Superficies de confort pediátrico (soporte):**
- Modo claro sin encandilamiento: canvas `#F6F8FC`, superficie elevada `#FFFFFF`, superficie suave `#EDF2FB`, texto secundario `#465685`, bordes sutiles `#D5DFF0`.
- Modo oscuro derivado del Marino Profundo: canvas `#061342`, superficie `#0E2266`, superficie elevada `#182D78`, texto `#F6F8FC` / `#B8C3FF`.
- Estados semánticos armonizados: éxito `#16804A`, aviso `#B8620B`, alerta `#C92434`.

---

## 4. Principios de UI Nativa y Arquitectura *Camera-First*

- **Camera-First en evaluaciones (Opción A aprobada en Stitch):** al tocar cualquiera de las 2 pruebas desde Inicio, la cámara frontal se abre a pantalla completa de inmediato con guía facial orgánica respirando en Cyan (`#23D4FC`), estado de encuadre en vivo y dock flotante en Marino Profundo con botón principal **Empezar prueba**. El cambio de actividad/duración vive en una hoja deslizable opcional de 1 toque.
- **Inicio limpio sin sobrecarga:** saludo + selector rápido de perfil en una fila, las 2 evaluaciones diferenciadas por color oficial arriba del pliegue y una fila compacta de última sesión.
- **Sin clichés de IA ("Native Slop"):** evitar bordes wireframe repetidos, *eyebrows* en mayúsculas innecesarios, degradados neón artificiales y emojis como íconos de navegación. Usar iconografía nativa (SF Symbols en iOS / formas geométricas limpias en Android) y navegación nativa (`NativeTabs`, `expo-router`).
