import { useAppTheme } from "@/src/contexts/ThemeContext";
import { type } from "@/src/theme";
import React from "react";
import { Platform, Text, TextProps } from "react-native";

interface TxtProps extends TextProps {
  variant?: keyof typeof type;
  color?: string;
  center?: boolean;
}

// On iPhone, Baloo sits high in its line. This centers it again.
const BALOO_DROP = Platform.OS === "ios" ? 0.17 : 0;

/** Text in one of the design's sizes. Follows the phone's text size setting. */
export const Txt: React.FC<TxtProps> = ({
  variant = "body",
  color,
  center,
  style,
  ...props
}) => {
  const { colors } = useAppTheme();
  const isBody = variant === "body" || variant === "caption";
  return (
    <Text
      maxFontSizeMultiplier={isBody ? 2 : 1.4}
      style={[
        type[variant],
        !isBody && { top: type[variant].fontSize * BALOO_DROP },
        { color: color ?? colors.text },
        center && { textAlign: "center" },
        style,
      ]}
      {...props}
    />
  );
};
