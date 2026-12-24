import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { ThemedText } from "@/components/themed-text";
import { radius, shadows, spacing, useBrandColors } from "@/theme";

export type BlinkStimulusId = "reading_discovery" | "calm_orbit";

export interface BlinkStimulusOption {
  id: BlinkStimulusId;
  title: string;
  subtitle: string;
}

export const BLINK_STIMULUS_OPTIONS: readonly BlinkStimulusOption[] = [
  {
    id: "reading_discovery",
    title: "Lectura curiosa",
    subtitle: "Datos breves y nítidos para leer en pantalla con calma",
  },
  {
    id: "calm_orbit",
    title: "Seguimiento visual",
    subtitle: "Movimiento suave y relajado sin necesidad de leer",
  },
];

interface ReadingCard {
  topic: string;
  title: string;
  body: string;
}

const READING_KIDS: readonly ReadingCard[] = [
  {
    topic: "Océanos",
    title: "Los pulpos tienen tres corazones",
    body: "Dos corazones bombean sangre hacia las branquias y el tercero la impulsa al resto del cuerpo. Además, su sangre es de color azul porque transporta oxígeno con cobre.",
  },
  {
    topic: "Espacio",
    title: "Un día en Venus dura más que un año",
    body: "Venus gira tan despacio sobre sí mismo que tarda más tiempo en dar una vuelta completa que en recorrer toda su órbita alrededor del Sol.",
  },
  {
    topic: "Naturaleza",
    title: "Las abejas reconocen rostros",
    body: "Aunque su cerebro es diminuto, las abejas pueden aprender patrones complejos e identificar caras humanas combinando formas como ojos, cejas y boca.",
  },
  {
    topic: "Animales",
    title: "Las nutrias se toman de la mano",
    body: "Cuando duermen flotando en el agua, las nutrias marinas se sujetan de las patas para que la corriente del mar no las separe durante la noche.",
  },
  {
    topic: "Ciencia",
    title: "Los ojos enfocan 50 veces por segundo",
    body: "Los músculos que mueven tus ojos son de los más rápidos del cuerpo. Parpadear de forma completa renueva una capa finísima de lágrimas que mantiene la visión nítida.",
  },
  {
    topic: "Planeta",
    title: "Hay árboles que se comunican bajo tierra",
    body: "En muchos bosques, las raíces se conectan mediante hongos microscópicos que comparten agua y nutrientes con árboles más jóvenes que crecen a la sombra.",
  },
];

const READING_TEENS: readonly ReadingCard[] = [
  {
    topic: "Astrofísica",
    title: "La luz del Sol tarda 8 minutos en llegar",
    body: "Aunque la luz viaja a casi 300.000 kilómetros por segundo, la distancia entre el Sol y la Tierra hace que cada amanecer que observamos haya ocurrido ocho minutos antes.",
  },
  {
    topic: "Biología",
    title: "El sistema de navegación de las aves",
    body: "Varias especies migratorias detectan el campo magnético terrestre gracias a proteínas sensibles a la luz ubicadas en su retina, actuando como una brújula biológica.",
  },
  {
    topic: "Océanos",
    title: "La fosa más profunda supera al Everest",
    body: "En el punto más hondo de la Fosa de las Marianas la presión supera mil veces la de la superficie, pero aun así habitan peces translúcidos y microorganismos únicos.",
  },
  {
    topic: "Tecnología",
    title: "Cómo funcionan los relojes atómicos",
    body: "En lugar de péndulos o cristales de cuarzo, los relojes atómicos miden las oscilaciones naturales de átomos de cesio; pierden menos de un segundo cada cien millones de años.",
  },
  {
    topic: "Salud visual",
    title: "Por qué parpadeamos menos frente a pantallas",
    body: "Cuando concentramos la atención en texto o videos digitales, la frecuencia de parpadeo puede bajar a la mitad y aumentar la proporción de parpadeos incompletos.",
  },
  {
    topic: "Neurociencia",
    title: "El cerebro filtra miles de estímulos por segundo",
    body: "Para evitar saturarse, la corteza visual prioriza los cambios de contraste y movimiento, construyendo una imagen estable incluso mientras realizamos pequeños movimientos oculares.",
  },
];

export function BlinkStimulus({
  stimulusId,
  ageYears,
  elapsedMs,
}: {
  stimulusId: BlinkStimulusId;
  ageYears: number;
  elapsedMs: number;
}) {
  if (stimulusId === "calm_orbit") {
    return <CalmOrbitStimulus />;
  }
  return <ReadingDiscoveryStimulus ageYears={ageYears} elapsedMs={elapsedMs} />;
}

function ReadingDiscoveryStimulus({
  ageYears,
  elapsedMs,
}: {
  ageYears: number;
  elapsedMs: number;
}) {
  const brand = useBrandColors();
  const cards = ageYears <= 12 ? READING_KIDS : READING_TEENS;
  const [manualOffset, setManualOffset] = useState(0);

  // Auto-advance calmly every 18 seconds while allowing natural manual taps
  const autoIndex = Math.floor(elapsedMs / 18_000);
  const currentIndex = (autoIndex + manualOffset) % cards.length;
  const card = cards[currentIndex];

  return (
    <View
      style={[
        styles.readingCard,
        {
          backgroundColor: brand.surface,
          borderColor: brand.border,
          boxShadow: shadows.card,
        },
      ]}
    >
      <View style={styles.readingTop}>
        <View style={[styles.topicBadge, { backgroundColor: brand.primarySoft }]}>
          <ThemedText variant="caption" style={{ color: brand.primary, fontWeight: "700" }}>
            {card.topic}
          </ThemedText>
        </View>
        <ThemedText variant="caption" style={{ color: brand.textSecondary }}>
          {currentIndex + 1} / {cards.length}
        </ThemedText>
      </View>

      <View style={styles.readingBody}>
        <ThemedText variant="title" style={{ color: brand.textPrimary }}>
          {card.title}
        </ThemedText>
        <ThemedText
          variant="body"
          style={[styles.readingParagraph, { color: brand.textPrimary }]}
        >
          {card.body}
        </ThemedText>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => setManualOffset((prev) => prev + 1)}
        style={({ pressed }) => [
          styles.nextButton,
          {
            backgroundColor: brand.canvas,
            borderColor: brand.border,
            opacity: pressed ? 0.75 : 1,
          },
        ]}
      >
        <ThemedText variant="subhead" style={{ color: brand.primary, fontWeight: "600" }}>
          Siguiente lectura →
        </ThemedText>
      </Pressable>
    </View>
  );
}

function CalmOrbitStimulus() {
  const brand = useBrandColors();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, { duration: 8000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [progress]);

  const orbStyle = useAnimatedStyle(() => {
    const angle = progress.value * Math.PI * 2;
    const translateX = Math.cos(angle) * 84;
    const translateY = Math.sin(angle * 2) * 44;
    return {
      transform: [{ translateX }, { translateY }],
    };
  });

  const pulseStyle = useAnimatedStyle(() => {
    const scale = 0.92 + Math.sin(progress.value * Math.PI * 2) * 0.12;
    return {
      transform: [{ scale }],
    };
  });

  return (
    <View
      style={[
        styles.orbitCard,
        {
          backgroundColor: brand.surface,
          borderColor: brand.border,
          boxShadow: shadows.card,
        },
      ]}
    >
      <ThemedText variant="subhead" style={{ color: brand.textSecondary, textAlign: "center" }}>
        Seguí el punto celeste con la mirada de forma relajada
      </ThemedText>

      <View style={[styles.orbitStage, { backgroundColor: brand.canvas, borderColor: brand.border }]}>
        <View style={[styles.orbitRing, { borderColor: brand.border }]} />
        <Animated.View
          style={[
            styles.orbitHalo,
            { backgroundColor: brand.primarySoft },
            orbStyle,
            pulseStyle,
          ]}
        >
          <View style={[styles.orbitCore, { backgroundColor: brand.primary }]} />
        </Animated.View>
      </View>

      <ThemedText variant="caption" style={{ color: brand.textSecondary, textAlign: "center" }}>
        Parpadeá normalmente, como lo hacés todos los días.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  readingCard: {
    flex: 1,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    justifyContent: "space-between",
    gap: spacing.lg,
  },
  readingTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topicBadge: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.smMd,
    borderRadius: radius.full,
  },
  readingBody: {
    flex: 1,
    justifyContent: "center",
    gap: spacing.md,
  },
  readingParagraph: {
    fontSize: 18,
    lineHeight: 28,
  },
  nextButton: {
    alignSelf: "flex-end",
    paddingVertical: spacing.smMd,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    minHeight: 46,
    justifyContent: "center",
  },
  orbitCard: {
    flex: 1,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.md,
  },
  orbitStage: {
    flex: 1,
    width: "100%",
    minHeight: 220,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  orbitRing: {
    position: "absolute",
    width: 196,
    height: 112,
    borderRadius: radius.full,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  orbitHalo: {
    width: 58,
    height: 58,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  orbitCore: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
  },
});
