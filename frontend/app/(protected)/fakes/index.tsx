import { callApi } from "@/lib/api";
import { Confetti } from "@/src/components/Confetti";
import { GameScreen, Loading } from "@/src/components/GameScreen";
import { Mascot, MascotMood } from "@/src/components/Mascot";
import { PlayerMenu } from "@/src/components/PlayerMenu";
import { Dots, GameButton, Txt } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useWide } from "@/src/hooks/useWide";
import { useStore } from "@/src/stores/store";
import { haptics, palette, radius, space } from "@/src/theme";
import { FakeCard, FakeResult } from "@/src/types/games";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Dimensions,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  Extrapolation,
  FadeInRight,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

const SWIPE =
  Platform.OS === "web" ? 100 : Dimensions.get("window").width * 0.25;
const GOOD_ROUND = 0.7;
const MAX_TILT = 12;

export default function FakeOrFactScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const wide = useWide();
  const getMe = useStore((state) => state.getMe);

  const [cards, setCards] = useState<FakeCard[] | null>(null);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [result, setResult] = useState<FakeResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const drag = useSharedValue(0);

  const load = useCallback(async () => {
    setCards(null);
    setMessage(null);
    const { data, error } = await callApi<FakeCard[]>("/fakes/round");
    setMessage(error);
    setCards(data);
    setIndex(0);
    setResults([]);
    setResult(null);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const card = cards?.[index];
  const right = results.filter(Boolean).length;

  const answer = async (saidFact: boolean) => {
    if (!card || sending || result) return;
    setSending(true);
    const { data, error } = await callApi<FakeResult>("/fakes/answer", "POST", {
      wordId: card.wordId,
      definition: card.definition,
      saidFact,
    });
    setSending(false);
    setMessage(error);
    if (!data) return;
    setResult(data);
    setResults((before) => [...before, data.correct]);
    if (data.correct) haptics.correct();
    else haptics.wrong();
  };

  const next = () => {
    if (cards && index + 1 >= cards.length) getMe();
    setResult(null);
    setMessage(null);
    setIndex(index + 1);
  };

  // In a browser: arrows to answer, Enter for the next word.
  const onKey = useRef<(key: string) => void>(undefined);
  useEffect(() => {
    onKey.current = (key) => {
      if (key === "ArrowRight") answer(true);
      else if (key === "ArrowLeft") answer(false);
      else if (key === "Enter" && result) next();
    };
  });
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "web") return;
      const listen = (event: KeyboardEvent) => {
        // Enter on a button already presses it.
        const onButton =
          event.key === "Enter" && document.activeElement !== document.body;
        if (!event.repeat && !onButton) onKey.current?.(event.key);
      };
      window.addEventListener("keydown", listen);
      return () => window.removeEventListener("keydown", listen);
    }, [])
  );

  const swipe = Gesture.Pan()
    .enabled(!result && !sending)
    .onUpdate((event) => {
      drag.value = event.translationX;
    })
    .onEnd((event) => {
      if (Math.abs(event.translationX) > SWIPE) {
        runOnJS(answer)(event.translationX > 0);
      }
      drag.value = withSpring(0);
    });

  const dragStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: drag.value },
      {
        rotate: `${interpolate(
          drag.value,
          [-SWIPE * 2, SWIPE * 2],
          [-MAX_TILT, MAX_TILT],
          Extrapolation.CLAMP
        )}deg`,
      },
    ],
  }));

  const factStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      drag.value,
      [SWIPE * 0.2, SWIPE],
      [0, 1],
      Extrapolation.CLAMP
    ),
  }));
  const fakeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      drag.value,
      [-SWIPE, -SWIPE * 0.2],
      [1, 0],
      Extrapolation.CLAMP
    ),
  }));

  if (!cards) {
    return (
      <GameScreen title="Fake or Fact">
        <Loading error={message} onRetry={load} />
      </GameScreen>
    );
  }

  if (!card) {
    const played = cards.length > 0;
    const won = played && right / cards.length >= GOOD_ROUND;
    return (
      <GameScreen title="Fake or Fact">
        <View style={styles.end}>
          <Mascot mood={won ? "happy" : "idle"} size={110} />
          <Txt variant="display" center>
            {played ? `${right} out of ${cards.length}` : "All done for today"}
          </Txt>
          {played && (
            <Dots total={cards.length} current={-1} results={results} />
          )}
          <Txt center color={colors.textSecondary}>
            {played
              ? `+${right} diamonds. Now try to fool your friends.`
              : "You've answered every word. Come back tomorrow!"}
          </Txt>
          <View style={styles.endButtons}>
            {played && (
              <GameButton title="Play again" icon="replay" onPress={load} />
            )}
            <GameButton
              title="Write a fake"
              icon="pencil"
              tone="quiet"
              onPress={() => router.push("/(protected)/fakes/write")}
            />
          </View>
        </View>
        {won && <Confetti />}
      </GameScreen>
    );
  }

  let mood: MascotMood = "idle";
  let edge = colors.border;
  if (result) {
    mood = result.correct ? "happy" : "sad";
    edge = result.correct ? palette.mint : palette.coral;
  }

  return (
    <GameScreen title="Fake or Fact">
      <GestureHandlerRootView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Dots total={cards.length} current={index} results={results} />
          <View style={styles.center}>
            <Mascot mood={mood} cue={index} size={64} />
          </View>

          <GestureDetector gesture={swipe}>
            <Animated.View
              key={card.wordId}
              entering={FadeInRight.duration(250)}
              collapsable={false}
            >
              <Animated.View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: edge },
                  dragStyle,
                ]}
              >
                <Animated.View
                  style={[styles.glow, styles.factGlow, factStyle]}
                >
                  <View style={[styles.stamp, styles.factStamp]}>
                    <Txt variant="h2" color={palette.ink}>
                      FACT
                    </Txt>
                  </View>
                </Animated.View>
                <Animated.View
                  style={[styles.glow, styles.fakeGlow, fakeStyle]}
                >
                  <View style={[styles.stamp, styles.fakeStamp]}>
                    <Txt variant="h2" color={palette.ink}>
                      FAKE
                    </Txt>
                  </View>
                </Animated.View>
                <Txt variant="display" center>
                  {card.word}
                </Txt>
                <Txt color={colors.textSecondary}>{card.partOfSpeech}</Txt>
                <Txt center style={styles.definition}>
                  {card.definition}
                </Txt>
              </Animated.View>
            </Animated.View>
          </GestureDetector>

          {result ? (
            <View accessibilityLiveRegion="polite" style={styles.result}>
              <View style={styles.verdict}>
                <MaterialCommunityIcons
                  name={result.correct ? "check-circle" : "close-circle"}
                  size={26}
                  color={result.correct ? palette.mint : palette.coral}
                />
                <Txt variant="h2">{verdict(result)}</Txt>
              </View>
              {!result.fact && <Txt center>Really: {result.definition}</Txt>}
              {result.author && result.authorId && (
                <View style={styles.center}>
                  <PlayerMenu
                    player={{ id: result.authorId, username: result.author }}
                    fakeId={result.fakeId}
                  />
                </View>
              )}
            </View>
          ) : (
            <Txt center color={colors.textSecondary}>
              {message ??
                (wide
                  ? "Press → for fact, ← for fake"
                  : "Swipe right for fact, left for fake")}
            </Txt>
          )}
        </ScrollView>

        <View style={styles.buttons}>
          {result ? (
            <GameButton title="Next" style={styles.button} onPress={next} />
          ) : (
            <>
              <GameButton
                title="Fake"
                icon="close"
                tone="coral"
                style={styles.button}
                disabled={sending}
                onPress={() => answer(false)}
              />
              <GameButton
                title="Fact"
                icon="check"
                tone="mint"
                style={styles.button}
                disabled={sending}
                onPress={() => answer(true)}
              />
            </>
          )}
        </View>
      </GestureHandlerRootView>
    </GameScreen>
  );
}

const verdict = ({ correct, fact, author }: FakeResult) => {
  if (fact) return correct ? "Right, it's a fact!" : "It was a fact!";
  if (author) {
    return correct ? `You caught ${author}'s fake!` : `${author} fooled you!`;
  }
  return correct ? "Right, it's a fake!" : "It was a fake!";
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space[5], gap: space[5] },
  center: { alignItems: "center" },
  card: {
    minHeight: 270,
    borderRadius: radius.xl,
    borderWidth: 3,
    padding: space[6],
    alignItems: "center",
    justifyContent: "center",
    gap: space[3],
  },
  definition: { fontSize: 20, lineHeight: 27, marginTop: space[4] },
  glow: {
    ...StyleSheet.absoluteFill,
    margin: -3,
    borderRadius: radius.xl,
    borderWidth: 4,
    shadowOpacity: 0.8,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 },
  },
  factGlow: {
    borderColor: palette.mint,
    shadowColor: palette.mint,
    alignItems: "flex-start",
  },
  fakeGlow: {
    borderColor: palette.coral,
    shadowColor: palette.coral,
    alignItems: "flex-end",
  },
  stamp: {
    margin: space[5],
    borderRadius: radius.sm,
    paddingHorizontal: space[4],
    paddingVertical: space[2],
  },
  factStamp: {
    backgroundColor: palette.mint,
    transform: [{ rotate: "-12deg" }],
  },
  fakeStamp: {
    backgroundColor: palette.coral,
    transform: [{ rotate: "12deg" }],
  },
  result: { gap: space[3] },
  verdict: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space[3],
  },
  buttons: { flexDirection: "row", gap: space[4], padding: space[5] },
  button: { flex: 1 },
  end: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space[5],
    padding: space[6],
  },
  endButtons: { alignSelf: "stretch", gap: space[4], marginTop: space[4] },
});
