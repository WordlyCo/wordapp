import { palette } from "@/src/theme";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const PIECES = 18;
const COLORS = [palette.gold, palette.goldDeep, "#FFE9A8"];

/** Gold sparks flying out from the middle of whatever holds this. */
export const RewardBurst: React.FC<{ size?: number }> = ({ size = 130 }) => {
  const still = useReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, {
      duration: 600,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress]);
  if (still) return null;
  return (
    <View pointerEvents="none" style={styles.middle}>
      {Array.from({ length: PIECES }, (_, index) => (
        <Spark key={index} index={index} size={size} progress={progress} />
      ))}
    </View>
  );
};

const Spark: React.FC<{
  index: number;
  size: number;
  progress: { value: number };
}> = ({ index, size, progress }) => {
  const angle = (index / PIECES) * Math.PI * 2;
  const reach = size * (index % 2 ? 1 : 0.65);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value ** 3,
    transform: [
      { translateX: Math.cos(angle) * reach * progress.value },
      { translateY: Math.sin(angle) * reach * progress.value },
      { scale: 1.2 - progress.value * 0.8 },
    ],
  }));
  return (
    <Animated.View
      style={[
        styles.spark,
        { backgroundColor: COLORS[index % COLORS.length] },
        style,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  middle: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  spark: { position: "absolute", width: 10, height: 10, borderRadius: 5 },
});
