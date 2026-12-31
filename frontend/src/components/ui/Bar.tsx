import { useAppTheme } from "@/src/contexts/ThemeContext";
import { motion, radius } from "@/src/theme";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

interface BarProps {
  /** From 0 to 1. */
  progress: number;
  color: string;
  height?: number;
}

/** How far along something is. The words next to it say the same. */
export const Bar: React.FC<BarProps> = ({ progress, color, height = 8 }) => {
  const { colors } = useAppTheme();
  const part = Math.min(Math.max(progress, 0), 1);
  const filled = useSharedValue(part);
  useEffect(() => {
    filled.value = withSpring(part, motion.springSoft);
  }, [part, filled]);
  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.min(filled.value, 1) * 100}%`,
  }));
  return (
    <View
      style={[styles.track, { height, backgroundColor: colors.surfaceAlt }]}
    >
      <Animated.View
        style={[styles.fill, { backgroundColor: color }, fillStyle]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  track: { borderRadius: radius.pill, overflow: "hidden" },
  fill: { height: "100%", borderRadius: radius.pill },
});
