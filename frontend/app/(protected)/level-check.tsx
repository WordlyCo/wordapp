import { callApi } from "@/lib/api";
import { Confetti } from "@/src/components/Confetti";
import { GameScreen, Loading } from "@/src/components/GameScreen";
import { Mascot } from "@/src/components/Mascot";
import { Bar, GameButton, Pressy, Txt } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { LevelCard } from "@/src/features/levels/components/LevelCard";
import { useStore } from "@/src/stores/store";
import { haptics, palette, radius, space } from "@/src/theme";
import { CheckAnswer, CheckStep, Level } from "@/src/types/levels";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Button } from "react-native-paper";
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
      haptics.reward();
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
        <Txt variant="h1" center>
          You're level {step.result.level}!
        </Txt>
        <Txt center color={colors.textSecondary}>
          Your practice starts here. Get words right and they'll get harder.
        </Txt>
        <View style={styles.wide}>
          <LevelCard level={step.result} />
        </View>
        <GameButton
          title="Start learning"
          style={styles.wide}
          onPress={() => router.back()}
        />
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
        <Bar
          progress={(step.number - 1) / step.total}
          color={palette.mint}
          height={12}
        />
        <Animated.View
          key={wordId}
          entering={FadeInRight.duration(250)}
          style={styles.question}
        >
          <Txt center color={colors.textSecondary}>
            {step.number} of {step.total}. What does this mean?
          </Txt>
          <Txt variant="display" center style={styles.word}>
            {word}
          </Txt>
          {options.map((option) => (
            <Pressy
              key={option}
              accessibilityLabel={option}
              disabled={sending}
              onPress={() => answer(option)}
            >
              <View
                style={[
                  styles.option,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Txt center>{option}</Txt>
              </View>
            </Pressy>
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
        <Txt variant="h1" center>
          Let's find your level
        </Txt>
        <Txt center color={colors.textSecondary}>
          Ten quick words. They get harder or easier as you answer, so it's fine
          not to know some.
        </Txt>
        <GameButton
          title="Start"
          loading={sending}
          style={styles.wide}
          onPress={startAgain}
        />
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
  content: { flexGrow: 1, padding: space[6] },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space[5],
  },
  wide: { alignSelf: "stretch" },
  question: { gap: space[4], paddingTop: space[7] },
  word: { marginBottom: space[4] },
  option: {
    minHeight: 56,
    justifyContent: "center",
    padding: space[5],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderBottomWidth: 4,
  },
});
