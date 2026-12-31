import { shuffleArray } from "@/lib/utils";
import { GameScreen, Loading } from "@/src/components/GameScreen";
import { Mascot, MascotMood } from "@/src/components/Mascot";
import { Dots, GameButton, Pressy, StatPill, Txt } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { diamondsFor } from "@/src/features/quiz/diamonds";
import { NO_QUIZ } from "@/src/stores/slice";
import { useStore } from "@/src/stores/store";
import { fonts, haptics, palette, radius, space } from "@/src/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo, useRef } from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from "react-native";
import Animated, { FadeInDown, FadeInRight } from "react-native-reanimated";

/** One question at a time, with what the word means after each answer. */
export default function QuizScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const words = useStore((state) => state.quizWords);
  const loading = useStore((state) => state.isFetchingDailyQuiz);
  const error = useStore((state) => state.quizWordsError);
  const stats = useStore((state) => state.quizStats);
  const startQuiz = useStore((state) => state.startQuiz);
  const setQuizStats = useStore((state) => state.setQuizStats);
  const updateWordProgress = useStore((state) => state.updateWordProgress);
  const updateDiamonds = useStore((state) => state.updateDiamonds);
  const updateAccuracy = useStore((state) => state.updateAccuracy);
  const diamonds = useStore((state) => state.user?.userStats?.diamonds ?? 0);

  const scroll = useRef<ScrollViewInstance>(null);

  const { currentIndex: index, selectedAnswer: picked, answerResults } = stats;
  const word = words[index];
  const rightOnes = word?.quiz?.correctOptions ?? [];
  const correct = rightOnes.includes(picked);

  // Saving an answer changes the word, which must not move the options around.
  const options = useMemo(
    () => shuffleArray(word?.quiz?.options ?? []),
    [word?.id]
  );

  if (error === NO_QUIZ) {
    return (
      <GameScreen title="Daily practice">
        <View style={styles.empty}>
          <Mascot mood="idle" size={110} />
          <Txt variant="h1" center>
            Nothing to practice yet
          </Txt>
          <Txt center color={colors.textSecondary}>
            Add a word list and your practice starts here.
          </Txt>
          <GameButton
            title="Find a word list"
            onPress={() => router.dismissTo("/(protected)/(tabs)/store")}
          />
        </View>
      </GameScreen>
    );
  }

  if (error || loading || !word) {
    return (
      <GameScreen title="Daily practice">
        <Loading error={error} onRetry={startQuiz} />
      </GameScreen>
    );
  }

  const answer = (option: string) => {
    if (picked) return;
    const isRight = rightOnes.includes(option);
    setQuizStats({
      ...stats,
      selectedAnswer: option,
      answerResults: { ...answerResults, [index]: isRight },
      score: stats.score + (isRight ? 1 : 0),
      correctAnswers: stats.correctAnswers + (isRight ? 1 : 0),
    });
    if (isRight) {
      haptics.correct();
      updateDiamonds(diamondsFor(word));
    } else {
      haptics.wrong();
    }
    updateAccuracy(isRight);

    const before = word.wordProgress;
    const point = isRight ? 1 : 0;
    updateWordProgress({
      wordId: word.id,
      practiceCount: (before?.practiceCount || 0) + 1,
      lastPracticed: new Date(),
      successCount: (before?.successCount || 0) + point,
      recognitionMasteryScore: (before?.recognitionMasteryScore || 0) + point,
      usageMasteryScore: (before?.usageMasteryScore || 0) + point,
      numberOfTimesToPractice: Math.max(
        (before?.numberOfTimesToPractice || 0) - point,
        0
      ),
    });
  };

  const next = () => {
    if (index + 1 < words.length) {
      setQuizStats({ ...stats, currentIndex: index + 1, selectedAnswer: "" });
      return;
    }
    setQuizStats({
      ...stats,
      totalTime: (Date.now() - stats.startTime) / 1000,
    });
    router.replace("/(protected)/quiz/summary");
  };

  let mood: MascotMood = "idle";
  if (picked) mood = correct ? "happy" : "sad";

  return (
    <GameScreen
      title="Daily practice"
      corner={<StatPill kind="diamonds" value={diamonds} />}
    >
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.content}
        onContentSizeChange={() => {
          // After a long question, the meaning can land below the screen.
          if (picked) scroll.current?.scrollToEnd();
          else scroll.current?.scrollTo({ y: 0, animated: false });
        }}
      >
        <Dots
          total={words.length}
          current={index}
          results={words.map((_, place) => answerResults[place])}
        />
        <View style={styles.center}>
          <Mascot mood={mood} cue={index} size={64} />
        </View>
        <Animated.View
          key={word.id}
          entering={FadeInRight.duration(250)}
          style={styles.question}
        >
          <Txt variant="h2" center style={styles.words}>
            {word.quiz?.question}
          </Txt>
          {options.map((option) => (
            <Option
              key={option}
              title={option}
              state={
                !picked
                  ? "open"
                  : rightOnes.includes(option)
                    ? "right"
                    : option === picked
                      ? "wrong"
                      : "other"
              }
              onPress={() => answer(option)}
            />
          ))}
        </Animated.View>

        {!!picked && (
          <Animated.View
            entering={FadeInDown.duration(250)}
            accessibilityLiveRegion="polite"
            style={styles.result}
          >
            <Txt variant="h2" center>
              {correct
                ? `Right! +${diamondsFor(word)} ${
                    diamondsFor(word) === 1 ? "diamond" : "diamonds"
                  }`
                : "Not this time"}
            </Txt>
            <Txt center>
              <Txt style={styles.bold}>{word.word}</Txt> means {word.definition}
            </Txt>
            {word.synonyms?.length > 0 && (
              <Txt center color={colors.textSecondary}>
                Close to: {word.synonyms.slice(0, 3).join(", ")}
              </Txt>
            )}
          </Animated.View>
        )}
      </ScrollView>
      {!!picked && (
        <View style={styles.button}>
          <GameButton
            title={index + 1 < words.length ? "Next" : "See how you did"}
            onPress={next}
          />
        </View>
      )}
    </GameScreen>
  );
}

const Option: React.FC<{
  title: string;
  state: "open" | "right" | "wrong" | "other";
  onPress: () => void;
}> = ({ title, state, onPress }) => {
  const { colors } = useAppTheme();
  const marked = state === "right" || state === "wrong";
  const color = state === "right" ? palette.mint : palette.coral;
  return (
    <Pressy
      accessibilityLabel={
        marked
          ? `${title}, ${state === "right" ? "the answer" : "not the answer"}`
          : title
      }
      disabled={state !== "open"}
      onPress={onPress}
    >
      <View
        style={[
          styles.option,
          {
            backgroundColor: marked ? `${color}26` : colors.surface,
            borderColor: marked ? color : colors.border,
          },
          state === "other" && styles.faded,
        ]}
      >
        <Txt center style={styles.optionText}>
          {title}
        </Txt>
        {marked && (
          <MaterialCommunityIcons
            name={state === "right" ? "check-circle" : "close-circle"}
            size={22}
            color={color}
          />
        )}
      </View>
    </Pressy>
  );
};

const styles = StyleSheet.create({
  content: { padding: space[5], gap: space[5] },
  center: { alignItems: "center" },
  empty: {
    flex: 1,
    justifyContent: "center",
    gap: space[5],
    padding: space[6],
  },
  question: { gap: space[4] },
  words: { marginBottom: space[4] },
  option: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space[3],
    padding: space[5],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderBottomWidth: 4,
  },
  optionText: { flexShrink: 1 },
  faded: { opacity: 0.5 },
  result: { gap: space[3] },
  bold: { fontFamily: fonts.bold },
  button: { padding: space[5] },
});
