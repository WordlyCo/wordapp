import { useAppTheme } from "@/src/contexts/ThemeContext";
import { haptics, palette, radius, space } from "@/src/theme";
import React from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Txt } from "./Txt";

interface ChipsProps<T extends string> {
  options: readonly T[];
  selected: T;
  onSelect: (option: T) => void;
}

/** A row of filters. One is always on. */
export const Chips = <T extends string>({
  options,
  selected,
  onSelect,
}: ChipsProps<T>) => {
  const { colors } = useAppTheme();
  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {options.map((option) => {
          const on = option === selected;
          return (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => {
                haptics.tap();
                onSelect(option);
              }}
              style={[
                styles.chip,
                {
                  backgroundColor: on ? palette.violet : colors.surface,
                  borderColor: on ? palette.violet : colors.border,
                },
              ]}
            >
              <Txt variant="h3" color={on ? palette.white : colors.text}>
                {option}
              </Txt>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: space[5],
    paddingVertical: space[3],
    gap: space[3],
  },
  chip: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: space[5],
    borderRadius: radius.pill,
    borderWidth: 1,
  },
});
