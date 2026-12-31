import { useAppTheme } from "@/src/contexts/ThemeContext";
import { palette, radius, space } from "@/src/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, View } from "react-native";
import { CountUp } from "./CountUp";
import type { IconName } from "./GameButton";

const LOOKS: Record<string, { icon: IconName; color: string }> = {
  streak: { icon: "fire", color: palette.coral },
  diamonds: { icon: "diamond-stone", color: palette.sky },
  level: { icon: "star-four-points", color: palette.violet },
};

interface StatPillProps {
  kind: "streak" | "diamonds" | "level";
  value: number;
  /** For the dark game screens, whatever the phone's theme. */
  onDark?: boolean;
}

export const StatPill: React.FC<StatPillProps> = ({ kind, value, onDark }) => {
  const { colors, dark } = useAppTheme();
  const { icon, color } = LOOKS[kind];
  const lift = kind === "level" && (dark || onDark);
  return (
    <View
      accessible
      accessibilityLabel={
        kind === "streak" ? `${value} day streak` : `${kind} ${value}`
      }
      style={[
        styles.pill,
        onDark
          ? styles.onDark
          : { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={18}
        color={lift ? "#B3A4FF" : color}
      />
      <CountUp
        value={value}
        variant="h3"
        color={onDark ? palette.white : colors.text}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
    minHeight: 36,
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  onDark: { backgroundColor: "#FFFFFF1F", borderColor: "#FFFFFF2E" },
});
