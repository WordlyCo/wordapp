import { useAppTheme } from "@/src/contexts/ThemeContext";
import React, { useEffect } from "react";
import { StyleSheet, Text } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

export type MascotMood = "idle" | "happy" | "sad" | "sleepy";

interface MascotProps {
  mood: MascotMood;
  size?: number;
  /** Change this to play the same reaction again. */
  cue?: number;
}

const EYES: Record<MascotMood, string> = {
  idle: "•  •",
  happy: "^  ^",
  sad: ">  <",
  sleepy: "–  –",
};

/**
 * Placeholder art: a letter tile with a face. When the real Rive file exists,
 * only this file has to change.
 */
export const Mascot: React.FC<MascotProps> = ({ mood, size = 72, cue = 0 }) => {
  const { colors } = useAppTheme();
  const lift = useSharedValue(0);
  const tilt = useSharedValue(0);
  const breath = useSharedValue(1);

  useEffect(() => {
    if (mood === "happy") {
      lift.value = withSequence(
        withTiming(-size * 0.25, { duration: 160 }),
        withSpring(0, { damping: 6, stiffness: 220 })
      );
    } else if (mood === "sad") {
      tilt.value = withSequence(
        withTiming(-10, { duration: 60 }),
        withRepeat(withTiming(10, { duration: 90 }), 4, true),
        withTiming(0, { duration: 60 })
      );
    } else if (mood === "sleepy") {
      breath.value = withRepeat(withTiming(1.05, { duration: 1600 }), -1, true);
    }
    return () => {
      [lift, tilt, breath].forEach(cancelAnimation);
      lift.value = 0;
      tilt.value = 0;
      breath.value = 1;
    };
  }, [mood, cue, size, lift, tilt, breath]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: lift.value },
      { rotate: `${tilt.value}deg` },
      { scale: breath.value },
    ],
  }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: size * 0.28,
          backgroundColor: colors.primary,
          borderBottomColor: "#3f3c94",
          borderBottomWidth: size * 0.07,
        },
        animatedStyle,
      ]}
    >
      <Text
        allowFontScaling={false}
        style={[styles.eyes, { fontSize: size * 0.24, lineHeight: size * 0.3 }]}
      >
        {EYES[mood]}
      </Text>
      <Text
        allowFontScaling={false}
        style={[styles.letter, { fontSize: size * 0.46, lineHeight: size * 0.5 }]}
      >
        W
      </Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  tile: { alignItems: "center", justifyContent: "center" },
  eyes: { color: "#fff", fontWeight: "900" },
  letter: { color: "#fff", fontWeight: "900" },
});
