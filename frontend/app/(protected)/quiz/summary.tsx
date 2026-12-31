import { Confetti } from "@/src/components/Confetti";
import { GameScreen } from "@/src/components/GameScreen";
import { Mascot } from "@/src/components/Mascot";
import { Dots, GameButton, StatPill, Txt } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { LevelCard } from "@/src/features/levels/components/LevelCard";
import { diamondsFor } from "@/src/features/quiz/diamonds";
import { useStore } from "@/src/stores/store";
import { haptics, space } from "@/src/theme";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

const GOOD_QUIZ = 0.7;

export default function SummaryScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const startQuiz = useStore((state) => state.startQuiz);
  const updatePracticeTime = useStore((state) => state.updatePracticeTime);
  const fetchLevel = useStore((state) => state.fetchLevel);
  const level = useStore((state) => state.level);
  const streak = useStore((state) => state.user?.userStats?.streak ?? 0);
  const [levelBefore] = useState(level?.level);
  // Kept, because playing again clears them while this is still on screen.
  const [{ results, diamonds, totalTime }] = useState(() => {
    const { quizWords, quizStats } = useStore.getState();
    const results = quizWords.map((_, i) => !!quizStats.answerResults[i]);
    const diamonds = quizWords.reduce(
      (sum, word, i) => sum + (results[i] ? diamondsFor(word) : 0),
      0
    );
    return { results, diamonds, totalTime: quizStats.totalTime };
  });

  useEffect(() => {
    fetchLevel();
    if (totalTime > 0) updatePracticeTime(Math.ceil(totalTime / 60));
    haptics.reward();
  }, [fetchLevel, updatePracticeTime, totalTime]);

  const right = results.filter(Boolean).length;
  const won = right >= results.length * GOOD_QUIZ;
  const movedUp = !!level && !!levelBefore && level.level > levelBefore;

  return (
    <GameScreen title="Daily practice">
      <ScrollView contentContainerStyle={styles.content}>
        <Mascot mood={won || movedUp ? "happy" : "idle"} size={110} />
        <Txt variant="display" center>
          {movedUp
            ? `Level ${level.level}!`
            : `${right} out of ${results.length}`}
        </Txt>
        <Dots total={results.length} current={-1} results={results} />
        <Txt center color={colors.textSecondary}>
          {diamonds > 0
            ? `+${diamonds} ${diamonds === 1 ? "diamond" : "diamonds"}. `
            : ""}
          {won ? "Great practice!" : "The tricky ones will come back."}
        </Txt>
        <StatPill kind="streak" value={streak} />
        <View style={styles.wide}>
          {level && <LevelCard level={level} />}
          <GameButton
            title="Practice again"
            icon="replay"
            onPress={() => {
              startQuiz();
              router.replace("/(protected)/quiz");
            }}
          />
          <GameButton title="Done" tone="quiet" onPress={() => router.back()} />
        </View>
      </ScrollView>
      {(won || movedUp) && <Confetti />}
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space[5],
    padding: space[6],
  },
  wide: { alignSelf: "stretch", gap: space[4], marginTop: space[4] },
});
