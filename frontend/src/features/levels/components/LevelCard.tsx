import { useAppTheme } from "@/src/contexts/ThemeContext";
import { Level } from "@/src/types/levels";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ProgressBar, Text } from "react-native-paper";

interface LevelCardProps {
  level: Level;
  onPress?: () => void;
}

/** The player's level, and how close they are to the next one. */
export const LevelCard: React.FC<LevelCardProps> = ({ level, onPress }) => {
  const { colors } = useAppTheme();
  const left = level.needed - level.learned;
  const atTop = level.level === level.topLevel;

  return (
    <Pressable
      accessibilityRole={onPress && "button"}
      accessibilityHint={onPress && "Opens the level check"}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={[styles.badge, { backgroundColor: colors.primary }]}>
        <Text style={[styles.number, { color: colors.onPrimary }]}>
          {level.level}
        </Text>
      </View>
      <View style={styles.words}>
        <Text style={[styles.name, { color: colors.onSurface }]}>
          {level.name}
        </Text>
        <ProgressBar
          progress={atTop ? 1 : level.learned / level.needed}
          color={colors.primary}
          style={styles.bar}
        />
        <Text style={{ color: colors.onSurfaceVariant }}>
          {atTop
            ? "The top level. Every word here is a hard one."
            : `${left} more ${left === 1 ? "word" : "words"} to level ${
                level.level + 1
              }`}
        </Text>
      </View>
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
  badge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  number: { fontSize: 24, fontWeight: "900" },
  words: { flex: 1, gap: 6 },
  name: { fontSize: 18, fontWeight: "800" },
  bar: { height: 8, borderRadius: 4 },
});
