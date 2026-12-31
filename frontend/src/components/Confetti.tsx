import React, { useEffect, useMemo } from "react";
import { Dimensions, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

const COLORS = ["#6C4CF1", "#22C98E", "#FFC23D", "#FF5A6E", "#3BB7FF"];
const PIECES = 32;

const Piece: React.FC<{ index: number }> = ({ index }) => {
  const { width, height } = Dimensions.get("window");
  const fall = useSharedValue(0);
  const look = useMemo(
    () => ({
      left: Math.random() * width,
      drift: (Math.random() - 0.5) * 120,
      spin: (Math.random() - 0.5) * 1440,
      delay: Math.random() * 500,
    }),
    [width]
  );

  useEffect(() => {
    fall.value = withDelay(
      look.delay,
      withTiming(1, { duration: 2200, easing: Easing.in(Easing.quad) })
    );
  }, [fall, look]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -20 + fall.value * (height + 40) },
      { translateX: fall.value * look.drift },
      { rotate: `${fall.value * look.spin}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.piece,
        { left: look.left, backgroundColor: COLORS[index % COLORS.length] },
        animatedStyle,
      ]}
    />
  );
};

/** Falls once over the whole screen. */
export const Confetti: React.FC = () => {
  if (useReducedMotion()) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: PIECES }, (_, index) => (
        <Piece key={index} index={index} />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  piece: {
    position: "absolute",
    top: 0,
    width: 8,
    height: 14,
    borderRadius: 2,
  },
});
