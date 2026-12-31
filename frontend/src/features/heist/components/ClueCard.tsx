import { useAppTheme } from "@/src/contexts/ThemeContext";
import { HeistClue } from "@/src/types/heist";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import Animated, { FlipInXUp } from "react-native-reanimated";

const LABELS: Record<HeistClue["kind"], string> = {
  opposite: "It's the opposite of",
  similar: "It's close to",
  sentence: "In a sentence",
  meaning: "It means",
  letters: "The letters",
};

interface ClueCardProps {
  number: number;
  /** Missing while the clue is still locked. */
  clue?: HeistClue;
}

export const ClueCard: React.FC<ClueCardProps> = ({ number, clue }) => {
  const { colors } = useAppTheme();

  if (!clue) {
    return (
      <View
        accessible
        accessibilityLabel={`Clue ${number}, locked`}
        style={[styles.card, styles.locked, { borderColor: colors.outline }]}
      >
        <MaterialCommunityIcons
          name="lock"
          size={16}
          color={colors.onSurfaceVariant}
        />
        <Text style={{ color: colors.onSurfaceVariant }}>Clue {number}</Text>
      </View>
    );
  }

  return (
    <Animated.View
      entering={FlipInXUp.duration(450)}
      accessible
      style={[styles.card, { backgroundColor: colors.primaryContainer }]}
    >
      <Text style={[styles.label, { color: colors.onPrimaryContainer }]}>
        {LABELS[clue.kind]}
      </Text>
      <Text style={[styles.text, { color: colors.onPrimaryContainer }]}>
        {clue.text}
      </Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: 14 },
  locked: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  label: { fontSize: 13, fontWeight: "600", marginBottom: 2 },
  text: { fontSize: 18, fontWeight: "700", lineHeight: 24 },
});
