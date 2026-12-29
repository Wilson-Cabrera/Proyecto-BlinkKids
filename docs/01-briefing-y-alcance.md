# 01 — Briefing y Alcance del Proyecto

## 1. Propósito de Blink Kids

**Blink Kids** es una aplicación móvil orientada a **niños y adolescentes de 8 a 17 años**, concebida desde la **oftalmología pediátrica** para evaluar y acompañar las alteraciones de la superficie ocular asociadas al uso de pantallas.

**Enfoque actual del MVP (Fase 1):**
- **Uso cotidiano en casa (niños + padres/tutores):** experiencia sencilla, guiada, amigable y confortable que permite realizar evaluaciones periódicas desde el celular familiar —sin necesidad de crear cuentas ni contraseñas— y compartir el informe PDF con su oftalmólogo.
- **Uso clínico / consultorio dedicado (a evaluar en etapas posteriores):** se mantiene el rigor científico y la trazabilidad de datos bajo el capó, pero los flujos específicos de consultorio/investigación quedan pausados para evaluar más adelante si resultan necesarios.

> **Estrategia multiplataforma:** Este repositorio corresponde a la **aplicación móvil nativa (Android e iOS)**. La futura **versión web** planteada por el equipo médico se desarrollará como un proyecto separado optimizado para navegador, compartiendo el mismo criterio científico y modelo de datos.

---

## 2. Perfiles de Usuario

| Perfil | Contexto de uso | Necesidad principal |
| :--- | :--- | :--- |
| **Niño / Adolescente (8–17 años)** | Casa (principal) y consultorio | Interfaz clara, atractiva, no infantilizante para adolescentes, cómoda para la vista e interactiva. |
| **Padre / Madre / Tutor** | Casa | Confianza, privacidad garantizada, guía sencilla para ubicar el celular/luz y compartir resultados en un toque. |
| **Oftalmólogo / Investigador** | Consultorio y análisis posterior | Datos confiables, códigos anónimos, umbrales consistentes y exportación limpia en CSV/JSON. |

---

## 3. Alcance del MVP (Fase 1)

### Módulo 1 — Análisis del Parpadeo
Utiliza la cámara frontal del dispositivo para registrar en tiempo real durante una tarea visual:
- Cantidad total de parpadeos durante la sesión.
- Frecuencia de parpadeo (parpadeos por minuto).
- Duración aproximada de cada parpadeo (en milisegundos).
- Clasificación y porcentaje de **parpadeos completos** vs. **parpadeos incompletos** (variable prioritaria, vinculada a la distribución deficiente de la película lagrimal).
- Indicador de calidad de detección (porcentaje de tiempo con rostro correctamente rastreado).

### Módulo 2 — Blink Kids Visual Stability Test (Visión Fluctuante)
Prueba digital interactiva para evaluar la percepción de cambios transitorios en la nitidez visual durante una tarea sostenida:
1. El niño comienza una actividad visual nítida (letras, figuras o símbolos).
2. El sistema registra el tiempo transcurrido de forma continua.
3. Al percibir borrosidad, el niño presiona un botón específico (*"Se ve borroso"*).
4. El sistema solicita realizar un parpadeo (*"Ahora parpadeá"*).
5. El niño indica si recuperó la nitidez visual (*"Veo nítido"* / *"Sigue borroso"*).
6. La prueba continúa para registrar nuevos episodios hasta completar la duración configurada.

**Variables obligatorias generadas:**
- Tiempo hasta la primera percepción de borrosidad (ms / segundos).
- Cantidad total de episodios de visión fluctuante.
- Tiempo de recuperación subjetiva después del parpadeo (por episodio y promedio).
- Porcentaje de episodios que mejoran después de parpadear.
- **Sincronización estricta** de todos estos eventos con la línea de tiempo de parpadeos registrada por la cámara frontal.

### Módulo 3 — Resultados y Exportación
- **Resumen amigable:** lectura clara para familias y pacientes al finalizar la sesión, con botón de compartir.
- **Vista clínica detallada:** indicadores completos y visualización temporal de parpadeos vs. episodios de borrosidad.
- **Exportación científica:** archivos CSV (resumen de sesiones + detalle de eventos sincronizados) y JSON.

---

## 4. Fuera de Alcance del MVP (Roadmap Fase 2+)

Funcionalidades ya contempladas a nivel de arquitectura para incorporarse en etapas posteriores sin refactorizar la base:
- **Respaldo automático en la nube (cuenta opcional de adulto con Supabase):** la app seguirá entrando sin login obligatorio (*local-first*), ofreciendo a padres/tutores activar una cuenta opcional (Google / Apple / enlace al correo) para sincronizar automáticamente perfiles y métricas numéricas (nunca videos ni fotos). Esto evita perder el historial al desinstalar la app o cambiar de teléfono, incluye eliminación de cuenta/datos (requisito de tiendas) y habilita la vinculación con el médico y la futura versión web.
- Cuestionario de síntomas de sequedad ocular y fatiga visual.
- Módulo interactivo de entrenamiento del parpadeo.
- Registro y gráficos de seguimiento longitudinal (evolución por semanas/meses).
- Eventual reactivación de un modo consultorio/investigación dedicado si surge como necesidad prioritaria.

---

## 5. Principios de Privacidad Pediátrica y Respaldo de Datos

- **Cero grabación multimedia:** el stream de la cámara se analiza en memoria frame a frame y se descarta al instante; nunca se guarda video ni fotos del menor.
- **Minimización de datos:** se utiliza solo un nombre o apodo (sin apellido), edad (8–17) y contexto visual breve (corrección visual, horas de pantalla, pantalla principal, molestias habituales y uso de gotas), evitando datos personales sensibles innecesarios.
- **Control local (etapa de pruebas con familias):** todos los perfiles y registros viven en el dispositivo (`expo-sqlite`) sin cuentas obligatorias; si se desinstala la app en esta etapa, el historial local se elimina (los informes PDF compartidos permanecen con la familia). En Fase 2+ se incorporará la **cuenta opcional de adulto en Supabase** para respaldo automático multi-dispositivo (esquema ya preparado con UUIDs, `updated_at` y `synced_at`).
