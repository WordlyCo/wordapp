import { Mascot, MascotMood } from "@/src/components/Mascot";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useStore } from "@/src/stores/store";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";

/** Today's Word Heist on the home screen. */
export const HeistCard: React.FC = () => {
  const { colors } = useAppTheme();
  const router = useRouter();
  const heist = useStore((state) => state.heist);
  const fetchHeist = useStore((state) => state.fetchHeist);
  const stats = useStore((state) => state.user?.userStats);

  useFocusEffect(
    useCallback(() => {
      fetchHeist();
    }, [fetchHeist])
  );

  const streakAtRisk =
    !!stats && stats.streak > 0 && stats.dailyProgress.wordsPracticed === 0;

  let mood: MascotMood = "idle";
  let message = "One secret word a day. Crack it from the clues.";
  if (heist?.finished) {
    mood = heist.solved ? "happy" : "idle";
    message = heist.solved
      ? `You cracked "${heist.word?.word}". New word tomorrow.`
      : `It was "${heist.word?.word}". New word tomorrow.`;
  } else if (streakAtRisk) {
    mood = "sleepy";
    message = "Play today to keep your streak alive.";
  } else if (heist?.guesses.length) {
    message = `${heist.nextReward} diamonds still up for grabs.`;
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push("/(protected)/heist")}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.primaryContainer,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Mascot mood={mood} size={68} />
      <View style={styles.words}>
        <Text style={[styles.title, { color: colors.onPrimaryContainer }]}>
          Word Heist
        </Text>
        <Text style={{ color: colors.onPrimaryContainer }}>{message}</Text>
      </View>
      <MaterialCommunityIcons
        name="chevron-right"
        size={26}
        color={colors.onPrimaryContainer}
      />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 20,
  },
  words: { flex: 1, gap: 2 },
  title: { fontSize: 20, fontWeight: "800" },
});
