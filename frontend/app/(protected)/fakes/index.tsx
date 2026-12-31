import { callApi } from "@/lib/api";
import { Confetti } from "@/src/components/Confetti";
import { GameScreen, Loading } from "@/src/components/GameScreen";
import { Mascot, MascotMood } from "@/src/components/Mascot";
import { PlayerMenu } from "@/src/components/PlayerMenu";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useStore } from "@/src/stores/store";
import { FakeCard, FakeResult } from "@/src/types/games";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { Dimensions, ScrollView, StyleSheet, View } from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import { Button, Text } from "react-native-paper";
import Animated, {
  Extrapolation,
  FadeInRight,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

const SWIPE = Dimensions.get("window").width * 0.25;
const GOOD_ROUND = 0.7;
const RIGHT_COLOR = "#0b7a5c";
const WRONG_COLOR = "#b83232";

export default function FakeOrFactScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const getMe = useStore((state) => state.getMe);

  const [cards, setCards] = useState<FakeCard[] | null>(null);
  const [index, setIndex] = useState(0);
  const [right, setRight] = useState(0);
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
    setRight(0);
    setResult(null);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const card = cards?.[index];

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
    if (data.correct) setRight((count) => count + 1);
    Haptics.notificationAsync(
      data.correct
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Error
    );
  };

  const next = () => {
    if (cards && index + 1 >= cards.length) getMe();
    setResult(null);
    setMessage(null);
    setIndex(index + 1);
  };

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
      { rotate: `${drag.value / 25}deg` },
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
          <Mascot mood={won ? "happy" : "idle"} size={96} />
          <Text style={[styles.score, { color: colors.onBackground }]}>
            {played ? `${right} out of ${cards.length}` : "All done for today"}
          </Text>
          <Text style={[styles.center, { color: colors.onBackground }]}>
            {played
              ? `+${right} diamonds. Now try to fool your friends.`
              : "You've answered every word. Come back tomorrow!"}
          </Text>
          <Button
            mode="contained"
            onPress={() => router.push("/(protected)/fakes/write")}
          >
            Write a fake
          </Button>
          {played && <Button onPress={load}>Play again</Button>}
        </View>
        {won && <Confetti />}
      </GameScreen>
    );
  }

  let mood: MascotMood = "idle";
  let cardColor = colors.primaryContainer;
  let cardText = colors.onPrimaryContainer;
  if (result) {
    mood = result.correct ? "happy" : "sad";
    cardColor = result.correct ? RIGHT_COLOR : WRONG_COLOR;
    cardText = "#ffffff";
  }

  return (
    <GameScreen title="Fake or Fact">
      <GestureHandlerRootView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.top}>
            <Mascot mood={mood} cue={index} size={64} />
            <Text style={{ color: colors.onSurfaceVariant }}>
              {index + 1} of {cards.length}
            </Text>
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
                  { backgroundColor: cardColor },
                  dragStyle,
                ]}
              >
                <Animated.View
                  style={[styles.stamp, styles.factStamp, factStyle]}
                >
                  <Text style={styles.stampText}>FACT</Text>
                </Animated.View>
                <Animated.View
                  style={[styles.stamp, styles.fakeStamp, fakeStyle]}
                >
                  <Text style={styles.stampText}>FAKE</Text>
                </Animated.View>
                <Text
                  style={[styles.word, { color: cardText }]}
                >
                  {card.word}
                </Text>
                <Text style={{ color: cardText }}>
                  {card.partOfSpeech}
                </Text>
                <Text
                  style={[
                    styles.definition,
                    { color: cardText },
                  ]}
                >
                  {card.definition}
                </Text>
              </Animated.View>
            </Animated.View>
          </GestureDetector>

          {result ? (
            <View accessibilityLiveRegion="polite" style={styles.result}>
              <Text style={[styles.verdict, { color: colors.onBackground }]}>
                {verdict(result)}
              </Text>
              {!result.fact && (
                <Text style={[styles.center, { color: colors.onBackground }]}>
                  Really: {result.definition}
                </Text>
              )}
              {result.author && result.authorId && (
                <View style={styles.menu}>
                  <PlayerMenu
                    player={{ id: result.authorId, username: result.author }}
                    fakeId={result.fakeId}
                  />
                </View>
              )}
            </View>
          ) : (
            <Text style={[styles.center, { color: colors.onSurfaceVariant }]}>
              {message ?? "Swipe right for fact, left for fake"}
            </Text>
          )}
        </ScrollView>

        <View style={styles.buttons}>
          {result ? (
            <Button mode="contained" style={styles.button} onPress={next}>
              Next
            </Button>
          ) : (
            <>
              <Button
                mode="outlined"
                icon="close"
                style={styles.button}
                disabled={sending}
                onPress={() => answer(false)}
              >
                Fake
              </Button>
              <Button
                mode="contained"
                icon="check"
                style={styles.button}
                disabled={sending}
                onPress={() => answer(true)}
              >
                Fact
              </Button>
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
    return correct
      ? `You caught ${author}'s fake!`
      : `${author} fooled you!`;
  }
  return correct ? "Right, it's a fake!" : "It was a fake!";
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 20 },
  top: { alignItems: "center", gap: 10 },
  card: {
    minHeight: 260,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  stamp: {
    position: "absolute",
    top: 20,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  factStamp: {
    left: 20,
    backgroundColor: RIGHT_COLOR,
    transform: [{ rotate: "-12deg" }],
  },
  fakeStamp: {
    right: 20,
    backgroundColor: WRONG_COLOR,
    transform: [{ rotate: "12deg" }],
  },
  stampText: { color: "#ffffff", fontSize: 24, lineHeight: 30, fontWeight: "900" },
  word: { fontSize: 34, lineHeight: 42, fontWeight: "900" },
  definition: {
    fontSize: 20,
    lineHeight: 27,
    textAlign: "center",
    marginTop: 12,
  },
  result: { gap: 6 },
  menu: { alignItems: "center" },
  verdict: { fontSize: 20, fontWeight: "800", textAlign: "center" },
  center: { textAlign: "center" },
  buttons: { flexDirection: "row", gap: 12, padding: 16 },
  button: { flex: 1 },
  end: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    padding: 24,
  },
  score: { fontSize: 28, lineHeight: 36, fontWeight: "900" },
});
