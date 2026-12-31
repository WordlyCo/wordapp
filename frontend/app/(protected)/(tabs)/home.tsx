import { Mascot, MascotMood } from "@/src/components/Mascot";
import { TabScreen } from "@/src/components/TabScreen";
import { Bar, Pressy, StatPill, Txt } from "@/src/components/ui";
import { UserAvatar } from "@/src/components/UserAvatar";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { HeistCard } from "@/src/features/heist/components/HeistCard";
import { FriendsStrip } from "@/src/features/home/components/FriendsStrip";
import { HomeCard } from "@/src/features/home/components/HomeCard";
import { LevelCard } from "@/src/features/levels/components/LevelCard";
import { useWide } from "@/src/hooks/useWide";
import { useStore } from "@/src/stores/store";
import { motion, palette, radius, space } from "@/src/theme";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

export default function HomeScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const wide = useWide();
  const user = useStore((state) => state.user);
  const getMe = useStore((state) => state.getMe);
  const level = useStore((state) => state.level);
  const fetchLevel = useStore((state) => state.fetchLevel);
  const heist = useStore((state) => state.heist);
  // Null means they never took or skipped the check.
  const needsLevel = user?.preferences?.wordLevel === null;

  const stats = user?.userStats;
  const streak = stats?.streak ?? 0;
  const practiced = stats?.dailyProgress.wordsPracticed ?? 0;
  const goal = stats?.dailyProgress.dailyWordGoal ?? 0;

  useFocusEffect(
    useCallback(() => {
      getMe();
      fetchLevel();
    }, [getMe, fetchLevel])
  );

  useEffect(() => {
    if (needsLevel) router.push("/(protected)/level-check");
  }, [needsLevel, router]);

  let mood: MascotMood = "idle";
  let bubble = "Hi! There's a new word to crack today.";
  if (goal > 0 && practiced >= goal) {
    mood = "happy";
    bubble = "Daily goal done. Nice work!";
  } else if (heist?.solved) {
    mood = "happy";
    bubble = "You cracked today's word! Fancy some practice?";
  } else if (streak > 0 && practiced === 0) {
    mood = "sleepy";
    bubble = `Play today to keep your ${streak} day streak.`;
  } else if (heist?.finished) {
    bubble = "A new heist opens tomorrow. Practice until then?";
  }

  const parts = [
    <View key="mascot" style={styles.mascot}>
      <Mascot mood={mood} size={76} />
      <View
        style={[
          styles.bubble,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Txt>{bubble}</Txt>
      </View>
    </View>,
    <HeistCard key="heist" />,
    <HomeCard
      key="practice"
      wide
      title="Daily practice"
      hint={`${practiced} of ${goal} words today`}
      icon="brain"
      color={palette.sky}
      onPress={() => router.push("/(protected)/quiz")}
    >
      <View style={styles.bar}>
        <Bar progress={goal ? practiced / goal : 0} color={palette.mint} />
      </View>
    </HomeCard>,
    <View key="halves" style={styles.halves}>
      <HomeCard
        title="Fake or Fact"
        hint="Spot the fakes"
        icon="drama-masks"
        color={palette.coral}
        style={styles.half}
        onPress={() => router.push("/(protected)/fakes")}
      />
      <HomeCard
        title="Collection"
        hint="Turn your cards gold"
        icon="cards"
        color={palette.mint}
        style={styles.half}
        onPress={() => router.push("/(protected)/(tabs)/progress")}
      />
    </View>,
    level && (
      <LevelCard
        key="level"
        level={level}
        onPress={() => router.push("/(protected)/level-check")}
      />
    ),
    <FriendsStrip key="friends" />,
  ].filter(Boolean);

  const show = (from: number, to?: number) =>
    parts.slice(from, to).map((part, index) => (
      <Animated.View
        key={from + index}
        entering={FadeInDown.delay((from + index) * motion.stagger).duration(
          350
        )}
      >
        {part}
      </Animated.View>
    ));

  return (
    <TabScreen>
      <View style={styles.top}>
        <Pressy
          accessibilityLabel="Your profile"
          onPress={() => router.push("/(protected)/(tabs)/profile")}
        >
          <UserAvatar
            path={user?.profilePictureUrl}
            size={44}
            color={user?.preferences?.profileBackgroundColor}
          />
        </Pressy>
        <View style={styles.pills}>
          <StatPill kind="streak" value={streak} />
          <StatPill kind="diamonds" value={stats?.diamonds ?? 0} />
          {level && <StatPill kind="level" value={level.level} />}
        </View>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {wide ? (
          <View style={styles.columns}>
            <View style={styles.main}>{show(0, 4)}</View>
            <View style={styles.aside}>{show(4)}</View>
          </View>
        ) : (
          show(0)
        )}
      </ScrollView>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space[5],
    paddingVertical: space[3],
  },
  pills: { flexDirection: "row", gap: space[3] },
  content: { padding: space[5], paddingTop: space[3], gap: space[5] },
  columns: { flexDirection: "row", gap: space[6] },
  main: { flex: 3, gap: space[5] },
  aside: { flex: 2, gap: space[5] },
  mascot: { flexDirection: "row", alignItems: "center", gap: space[4] },
  bubble: {
    flex: 1,
    padding: space[5],
    borderWidth: 1,
    borderRadius: radius.lg,
    borderBottomLeftRadius: space[2],
  },
  halves: { flexDirection: "row", gap: space[4] },
  half: { flex: 1 },
  bar: { marginTop: space[3] },
});
