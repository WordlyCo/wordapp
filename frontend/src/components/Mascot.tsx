import { gradients, palette } from "@/src/theme";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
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

/** The violet blob: bounces when happy, droops when sad, blinks in between. */
export const Mascot: React.FC<MascotProps> = ({ mood, size = 72, cue = 0 }) => {
  const still = useReducedMotion();
  const lift = useSharedValue(0);
  const squash = useSharedValue(1);
  const blink = useSharedValue(1);

  useEffect(() => {
    if (still) return;
    if (mood === "happy") {
      lift.value = withRepeat(
        withSequence(
          withTiming(-size * 0.22, { duration: 180 }),
          withSpring(0, { damping: 7, stiffness: 240 })
        ),
        2
      );
      squash.value = withSequence(
        withTiming(1.1, { duration: 180 }),
        withSpring(1, { damping: 6, stiffness: 220 })
      );
    } else if (mood === "sad") {
      squash.value = withTiming(0.86, { duration: 400 });
    } else {
      squash.value = withRepeat(
        withTiming(1.04, { duration: mood === "sleepy" ? 1800 : 1300 }),
        -1,
        true
      );
    }
    if (mood === "idle") {
      blink.value = withRepeat(
        withDelay(
          2600,
          withSequence(
            withTiming(0.1, { duration: 80 }),
            withTiming(1, { duration: 100 })
          )
        ),
        -1
      );
    }
    return () => {
      [lift, squash, blink].forEach(cancelAnimation);
      lift.value = 0;
      squash.value = 1;
      blink.value = 1;
    };
  }, [mood, cue, size, still, lift, squash, blink]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: lift.value },
      { scaleY: squash.value },
      { scaleX: 2 - squash.value },
    ],
    transformOrigin: "bottom",
  }));
  const eyeStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: blink.value }],
  }));

  const eye = size * 0.2;
  const line = Math.max(2, size * 0.05);
  const eyes =
    mood === "happy" || mood === "sleepy"
      ? // Closed: curved up when happy, down when asleep.
        [0, 1].map((side) => (
          <View
            key={side}
            style={{
              width: eye,
              height: eye * 0.6,
              borderColor: palette.white,
              [mood === "happy" ? "borderTopWidth" : "borderBottomWidth"]: line,
              borderRadius: eye * 0.5,
            }}
          />
        ))
      : [0, 1].map((side) => (
          <Animated.View
            key={side}
            style={[
              styles.eye,
              { width: eye, height: eye * 1.15, borderRadius: eye },
              eyeStyle,
            ]}
          >
            <View
              style={{
                width: eye * 0.5,
                height: eye * 0.5,
                borderRadius: eye,
                backgroundColor: palette.ink,
                marginTop: mood === "sad" ? eye * 0.35 : 0,
              }}
            />
          </Animated.View>
        ));

  const smile = mood !== "sad";
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width: size, height: size }, bodyStyle]}
    >
      <LinearGradient
        colors={gradients.brand}
        style={[
          styles.body,
          {
            borderTopLeftRadius: size * 0.5,
            borderTopRightRadius: size * 0.46,
            borderBottomLeftRadius: size * 0.36,
            borderBottomRightRadius: size * 0.4,
          },
        ]}
      >
        <View
          style={[
            styles.shine,
            {
              width: size * 0.2,
              height: size * 0.1,
              top: size * 0.12,
              left: size * 0.2,
            },
          ]}
        />
        <View style={[styles.eyes, { gap: size * 0.13 }]}>{eyes}</View>
        <View
          style={{
            width: size * (smile ? 0.22 : 0.16),
            height: size * 0.1,
            marginTop: size * 0.05,
            borderColor: palette.white,
            [smile ? "borderBottomWidth" : "borderTopWidth"]: line,
            borderRadius: size * 0.1,
          }}
        />
      </LinearGradient>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: "center", justifyContent: "center" },
  shine: {
    position: "absolute",
    borderRadius: 99,
    backgroundColor: "#FFFFFF55",
    transform: [{ rotate: "-24deg" }],
  },
  eyes: { flexDirection: "row", alignItems: "center" },
  eye: {
    backgroundColor: palette.white,
    alignItems: "center",
    justifyContent: "center",
  },
});
