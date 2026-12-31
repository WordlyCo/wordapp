import { Bar, Pressy, Txt } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { gradients, palette, radius, space } from "@/src/theme";
import { Level } from "@/src/types/levels";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, View } from "react-native";

interface LevelCardProps {
  level: Level;
  onPress?: () => void;
}

/** The player's level, and how close they are to the next one. */
export const LevelCard: React.FC<LevelCardProps> = ({ level, onPress }) => {
  const { colors } = useAppTheme();
  const left = level.needed - level.learned;
  const atTop = level.level === level.topLevel;

  const card = (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <LinearGradient colors={gradients.brand} style={styles.badge}>
        <Txt variant="number" color={palette.white}>
          {level.level}
        </Txt>
      </LinearGradient>
      <View style={styles.words}>
        <Txt variant="h3">{level.name}</Txt>
        <Bar
          progress={atTop ? 1 : level.learned / level.needed}
          color={colors.primary}
        />
        <Txt variant="caption" color={colors.textSecondary}>
          {atTop
            ? "The top level. Every word here is a hard one."
            : `${left} more ${left === 1 ? "word" : "words"} to level ${
                level.level + 1
              }`}
        </Txt>
      </View>
    </View>
  );

  return onPress ? (
    <Pressy accessibilityHint="Opens the level check" onPress={onPress}>
      {card}
    </Pressy>
  ) : (
    card
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
    padding: space[5],
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  badge: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  words: { flex: 1, gap: space[3] },
});
