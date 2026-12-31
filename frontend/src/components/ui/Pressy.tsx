import { haptics, motion } from "@/src/theme";
import React from "react";
import { Pressable, PressableProps, StyleProp, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

interface PressyProps extends Omit<PressableProps, "style" | "children"> {
  children: React.ReactNode;
  /** On the outside, for size and place. */
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
}

/** Anything that shrinks a little under your finger. */
export const Pressy: React.FC<PressyProps> = ({
  children,
  style,
  scaleTo = 0.96,
  onPress,
  ...props
}) => {
  const pressed = useSharedValue(0);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.value * (1 - scaleTo) }],
  }));
  return (
    <Pressable
      accessibilityRole="button"
      style={style}
      onPressIn={() => {
        pressed.value = withSpring(1, motion.springTap);
      }}
      onPressOut={() => {
        pressed.value = withSpring(0, motion.springTap);
      }}
      onPress={(event) => {
        haptics.tap();
        onPress?.(event);
      }}
      {...props}
    >
      <Animated.View style={animatedStyle}>{children}</Animated.View>
    </Pressable>
  );
};
