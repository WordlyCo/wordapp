import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useEffect } from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

const SMALLEST = 20;
const BIGGEST = 34;
const FULL_SIZE_STREAK = 30;

/** Grows with the streak, and only burns while there is one. */
export const StreakFlame: React.FC<{ streak: number; color: string }> = ({
  streak,
  color,
}) => {
  const flicker = useSharedValue(1);
  const lit = streak > 0;
  const size =
    SMALLEST +
    (BIGGEST - SMALLEST) * Math.min(streak / FULL_SIZE_STREAK, 1);

  useEffect(() => {
    flicker.value = lit
      ? withRepeat(withTiming(1.12, { duration: 700 }), -1, true)
      : 1;
  }, [lit, flicker]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: flicker.value }],
    transformOrigin: "bottom",
  }));

  return (
    <Animated.View style={animatedStyle}>
      <MaterialCommunityIcons
        name={lit ? "fire" : "fire-off"}
        size={size}
        color={color}
      />
    </Animated.View>
  );
};
