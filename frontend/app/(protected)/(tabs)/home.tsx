import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect } from "react";
import { View, StyleSheet } from "react-native";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import {
  QuickActions,
  DailyProgress,
  LearningInsights,
} from "@/src/features/home/components";
import { HeistCard } from "@/src/features/heist/components/HeistCard";
import { LevelCard } from "@/src/features/levels/components/LevelCard";
import { useStore } from "@/src/stores/store";
import { usePulsate } from "@/src/hooks/usePulsate";

export default function HomeScreen() {
  const { colors } = useAppTheme();
  const scrollY = useSharedValue(0);

  const userStats = useStore((state) => state.user?.userStats);
  const fetchUser = useStore((state) => state.getMe);
  const isFetchingUser = useStore((state) => state.isFetchingUser);

  const router = useRouter();
  const level = useStore((state) => state.level);
  const fetchLevel = useStore((state) => state.fetchLevel);
  // Null means they never took or skipped the check.
  const needsLevel = useStore(
    (state) => state.user?.preferences?.wordLevel === null
  );

  const pulsate = usePulsate();

  useFocusEffect(
    useCallback(() => {
      fetchLevel();
    }, [fetchLevel])
  );

  useEffect(() => {
    if (needsLevel) router.push("/(protected)/level-check");
  }, [needsLevel, router]);

  useEffect(() => {
    fetchUser();
  }, []);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Animated.ScrollView
        contentContainerStyle={styles.scrollViewContainer}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <LearningInsights
          streak={userStats?.streak ?? 0}
          wordsMastered={userStats?.learningInsights.wordsMastered ?? 0}
          accuracy={userStats?.learningInsights.accuracy ?? 0}
          diamonds={userStats?.diamonds ?? 0}
          isLoading={isFetchingUser}
          pulsate={pulsate}
        />
        {level && (
          <LevelCard
            level={level}
            onPress={() => router.push("/(protected)/level-check")}
          />
        )}
        <HeistCard />
        <QuickActions isLoading={isFetchingUser} pulsate={pulsate} />
        <DailyProgress
          wordsLearned={userStats?.dailyProgress.wordsPracticed ?? 0}
          totalWordsGoal={userStats?.dailyProgress.dailyWordGoal ?? 0}
          practiceTime={userStats?.dailyProgress.practiceTime ?? 0}
          practiceTimeGoal={userStats?.dailyProgress.dailyPracticeTimeGoal ?? 0}
          isLoading={isFetchingUser}
          pulsate={pulsate}
        />
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollViewContainer: {
    padding: 16,
    gap: 16,
  },
});
