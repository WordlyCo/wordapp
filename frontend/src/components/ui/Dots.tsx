import { useAppTheme } from "@/src/contexts/ThemeContext";
import { palette, radius } from "@/src/theme";
import React from "react";
import { StyleSheet, View } from "react-native";

interface DotsProps {
  total: number;
  current: number;
  /** Right or wrong for each one answered so far. */
  results: boolean[];
}

/** How far through a round you are, and how it's going. */
export const Dots: React.FC<DotsProps> = ({ total, current, results }) => {
  const { colors } = useAppTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${Math.min(current + 1, total)} of ${total}, ${
        results.filter(Boolean).length
      } right`}
      style={styles.row}
    >
      {Array.from({ length: total }, (_, index) => (
        <View
          key={index}
          style={[
            styles.dot,
            index === current && styles.current,
            // A wrong answer is also smaller, for anyone who can't tell colors.
            results[index] === false && styles.wrong,
            {
              backgroundColor:
                results[index] === undefined
                  ? index === current
                    ? colors.primary
                    : colors.border
                  : results[index]
                    ? palette.mint
                    : palette.coral,
            },
          ]}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 14,
  },
  dot: { width: 12, height: 12, borderRadius: radius.pill },
  current: { width: 26 },
  wrong: { width: 8, height: 8 },
});
