import { useAppTheme } from "@/src/contexts/ThemeContext";
import {
  buttonEdge,
  haptics,
  motion,
  palette,
  radius,
  space,
} from "@/src/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Txt } from "./Txt";

export type IconName = React.ComponentProps<
  typeof MaterialCommunityIcons
>["name"];

interface GameButtonProps {
  title: string;
  onPress: () => void;
  icon?: IconName;
  /** mint and coral answer a question; quiet is for the second choice. */
  tone?: "violet" | "mint" | "coral" | "white" | "quiet";
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** The chunky button. Its face drops onto the darker edge when pressed. */
export const GameButton: React.FC<GameButtonProps> = ({
  title,
  onPress,
  icon,
  tone = "violet",
  disabled = false,
  loading = false,
  style,
}) => {
  const { colors } = useAppTheme();
  const pressed = useSharedValue(0);
  const off = disabled || loading;

  const [face, edge, ink] = {
    violet: [palette.violet, palette.violetDeep, palette.white],
    mint: [palette.mint, palette.mintDeep, palette.ink],
    coral: [palette.coral, palette.coralDeep, palette.ink],
    white: [palette.white, "#CFC5FF", palette.violetDeep],
    quiet: [colors.surfaceAlt, colors.border, colors.text],
  }[tone];

  const wholeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.value * 0.04 }],
  }));
  const faceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: pressed.value * buttonEdge }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: off, busy: loading }}
      disabled={off}
      style={style}
      onPressIn={() => {
        pressed.value = withSpring(1, motion.springTap);
      }}
      onPressOut={() => {
        pressed.value = withSpring(0, motion.springTap);
      }}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
    >
      <Animated.View
        style={[
          styles.edge,
          { backgroundColor: edge, opacity: disabled ? 0.45 : 1 },
          wholeStyle,
        ]}
      >
        <Animated.View
          style={[styles.face, { backgroundColor: face }, faceStyle]}
        >
          {loading ? (
            <ActivityIndicator color={ink} />
          ) : (
            <>
              {icon && (
                <MaterialCommunityIcons name={icon} size={22} color={ink} />
              )}
              <Txt variant="button" color={ink} center style={styles.title}>
                {title}
              </Txt>
            </>
          )}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  edge: { borderRadius: radius.lg, paddingBottom: buttonEdge },
  face: {
    minHeight: 56,
    borderRadius: radius.lg,
    paddingHorizontal: space[5],
    paddingVertical: space[3],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space[3],
  },
  title: { flexShrink: 1 },
});
