import { callApi } from "@/lib/api";
import { Confetti } from "@/src/components/Confetti";
import { GameScreen, Loading } from "@/src/components/GameScreen";
import { Mascot } from "@/src/components/Mascot";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { LevelCard } from "@/src/features/levels/components/LevelCard";
import { useStore } from "@/src/stores/store";
import { CheckAnswer, CheckStep, Level } from "@/src/types/levels";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Button, ProgressBar, Text } from "react-native-paper";
import Animated, { FadeInRight } from "react-native-reanimated";

/** A few words, harder or easier with each answer, to find the right level. */
export default function LevelCheckScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const isNew = useStore((state) => !state.user?.preferences?.wordLevel);
  const getMe = useStore((state) => state.getMe);
  const fetchLevel = useStore((state) => state.fetchLevel);

  const [answers, setAnswers] = useState<CheckAnswer[]>([]);
  const [step, setStep] = useState<CheckStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const send = async (next: CheckAnswer[]) => {
    if (sending) return;
    setSending(true);
    setAnswers(next);
    const { data, error } = await callApi<CheckStep>("/levels/check", "POST", {
      answers: next,
    });
    setSending(false);
    setError(error);
    if (!data) return;
    setStep(data);
    if (data.result) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      getMe();
      fetchLevel();
    }
  };

  const skip = async () => {
    if (sending) return;
    setSending(true);
    const { error } = await callApi<Level>("/levels/skip", "POST");
    if (!error) await Promise.all([getMe(), fetchLevel()]);
    setSending(false);
    if (error) setError(error);
    else router.back();
  };

  const answer = (text: string) => {
    if (!step?.question) return;
    Haptics.selectionAsync();
    send([...answers, { wordId: step.question.wordId, answer: text }]);
  };

  const startAgain = () => {
    setStep(null);
    send([]);
  };

  let content;
  if (step?.result) {
    content = (
      <View style={styles.center}>
        <Mascot mood="happy" size={110} />
        <Text style={[styles.heading, { color: colors.onBackground }]}>
          You're level {step.result.level}!
        </Text>
        <Text style={[styles.text, { color: colors.onSurfaceVariant }]}>
          Your practice starts here. Get words right and they'll get harder.
        </Text>
        <View style={styles.wide}>
          <LevelCard level={step.result} />
        </View>
        <Button
          mode="contained"
          onPress={() => router.back()}
          style={styles.wide}
          contentStyle={styles.button}
        >
          Start learning
        </Button>
      </View>
    );
  } else if (error) {
    content = (
      <Loading
        error={error}
        onRetry={() => (step ? send(answers) : setError(null))}
      />
    );
  } else if (step?.question) {
    const { word, wordId, options } = step.question;
    content = (
      <>
        <ProgressBar
          progress={(step.number - 1) / step.total}
          color={colors.primary}
          style={styles.bar}
        />
        <Animated.View
          key={wordId}
          entering={FadeInRight.duration(250)}
          style={styles.question}
        >
          <Text style={[styles.text, { color: colors.onSurfaceVariant }]}>
            {step.number} of {step.total}. What does this mean?
          </Text>
          <Text style={[styles.word, { color: colors.onBackground }]}>
            {word}
          </Text>
          {options.map((option) => (
            <Pressable
              key={option}
              accessibilityRole="button"
              disabled={sending}
              onPress={() => answer(option)}
              style={({ pressed }) => [
                styles.option,
                {
                  backgroundColor: pressed
                    ? colors.primaryContainer
                    : colors.surface,
                  borderColor: colors.outline,
                },
              ]}
            >
              <Text style={[styles.optionText, { color: colors.onSurface }]}>
                {option}
              </Text>
            </Pressable>
          ))}
          <Button disabled={sending} onPress={() => answer("")}>
            I don't know
          </Button>
        </Animated.View>
      </>
    );
  } else {
    content = (
      <View style={styles.center}>
        <Mascot mood="idle" size={110} />
        <Text style={[styles.heading, { color: colors.onBackground }]}>
          Let's find your level
        </Text>
        <Text style={[styles.text, { color: colors.onSurfaceVariant }]}>
          Ten quick words. They get harder or easier as you answer, so it's fine
          not to know some.
        </Text>
        <Button
          mode="contained"
          loading={sending}
          onPress={startAgain}
          style={styles.wide}
          contentStyle={styles.button}
        >
          Start
        </Button>
        {isNew && (
          <Button disabled={sending} onPress={skip}>
            Skip, start me with easy words
          </Button>
        )}
      </View>
    );
  }

  return (
    <GameScreen title="Level check">
      <ScrollView contentContainerStyle={styles.content}>{content}</ScrollView>
      {step?.result && <Confetti />}
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: 20 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  wide: { alignSelf: "stretch" },
  button: { paddingVertical: 6 },
  heading: { fontSize: 28, fontWeight: "900", textAlign: "center" },
  text: { fontSize: 16, lineHeight: 22, textAlign: "center" },
  bar: { height: 10, borderRadius: 5 },
  question: { gap: 12, paddingTop: 28 },
  word: {
    fontSize: 36,
    lineHeight: 44,
    fontWeight: "900",
    textAlign: "center",
    marginBottom: 12,
  },
  option: { padding: 16, borderRadius: 16, borderWidth: 1 },
  optionText: { fontSize: 17, lineHeight: 23, textAlign: "center" },
});
