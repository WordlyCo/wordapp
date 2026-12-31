import { useAppTheme } from "@/src/contexts/ThemeContext";
import { COLUMN } from "@/src/hooks/useWide";
import { palette, radius } from "@/src/theme";
import React, { useEffect, useRef, useState } from "react";
import {
  StyleSheet,
  TextInput,
  TextInputProps,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Txt } from "./Txt";

interface SlotsProps extends Omit<
  TextInputProps,
  "value" | "onChangeText" | "style"
> {
  length: number;
  value: string;
  onChangeText?: (text: string) => void;
  label: string;
  onDark?: boolean;
  /** Change this to shake the boxes. */
  shakeCue?: number;
  /** Shows the answer in gold, letter by letter. */
  won?: boolean;
}

const GAP = 6;
const SIDES = 48;

/** One box per letter or digit, filled from a hidden text field. */
export const Slots: React.FC<SlotsProps> = ({
  length,
  value,
  onChangeText,
  label,
  onDark = false,
  shakeCue = 0,
  won = false,
  ...props
}) => {
  const { colors, dark } = useAppTheme();
  const { width } = useWindowDimensions();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const shake = useSharedValue(0);
  const box = Math.min(
    48,
    (Math.min(width, COLUMN) - SIDES - GAP * (length - 1)) / length
  );

  useEffect(() => {
    if (!shakeCue) return;
    shake.value = withSequence(
      withTiming(-8, { duration: 50 }),
      withRepeat(withTiming(8, { duration: 70 }), 4, true),
      withTiming(0, { duration: 50 })
    );
  }, [shakeCue, shake]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value }],
  }));

  const empty = onDark ? "#FFFFFF14" : colors.surfaceAlt;
  const line = onDark ? "#FFFFFF40" : colors.border;
  const active = onDark ? "#B3A4FF" : colors.primary;

  return (
    <View>
      <Animated.View
        style={[styles.row, shakeStyle]}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden={!won}
        accessible={won}
        accessibilityLabel={won ? value : undefined}
      >
        {Array.from({ length }, (_, index) => {
          const letter = value[index]?.toUpperCase();
          const next = focused && index === Math.min(value.length, length - 1);
          return (
            <View
              key={index}
              style={[
                styles.box,
                {
                  width: box,
                  height: Math.max(box * 1.2, 40),
                  backgroundColor: won ? palette.gold : empty,
                  borderColor: won ? palette.goldDeep : next ? active : line,
                },
                won && styles.glow,
              ]}
            >
              {letter && (
                <Animated.View
                  key={won ? "won" : letter}
                  entering={
                    won
                      ? FadeInUp.delay(index * 60)
                          .springify()
                          .damping(11)
                      : undefined
                  }
                >
                  <Txt
                    variant="number"
                    allowFontScaling={false}
                    color={
                      won ? palette.ink : onDark ? palette.white : colors.text
                    }
                    style={{ fontSize: Math.min(26, box * 0.72) }}
                  >
                    {letter}
                  </Txt>
                </Animated.View>
              )}
            </View>
          );
        })}
      </Animated.View>
      {!won && (
        <TextInput
          ref={input}
          accessibilityLabel={label}
          value={value}
          maxLength={length}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          caretHidden
          keyboardAppearance={onDark || dark ? "dark" : "light"}
          style={styles.input}
          {...props}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "center", gap: GAP },
  box: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    borderWidth: 2,
  },
  glow: {
    shadowColor: palette.gold,
    shadowOpacity: 0.9,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  // Over the boxes, so a tap or a paste lands on it.
  input: { ...StyleSheet.absoluteFill, color: "transparent", fontSize: 16 },
});
