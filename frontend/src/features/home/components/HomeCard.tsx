import { IconName, Pressy, Txt } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { radius, space } from "@/src/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";

interface HomeCardProps {
  title: string;
  hint: string;
  icon: IconName;
  color: string;
  onPress: () => void;
  /** Icon beside the words instead of above them. */
  wide?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Under the words, such as a progress bar. */
  children?: React.ReactNode;
}

/** A game or a place to go, on Home and Play. */
export const HomeCard: React.FC<HomeCardProps> = ({
  title,
  hint,
  icon,
  color,
  onPress,
  wide,
  style,
  children,
}) => {
  const { colors } = useAppTheme();
  return (
    <Pressy
      accessibilityLabel={title}
      accessibilityHint={hint}
      onPress={onPress}
      style={style}
    >
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
          wide && styles.wide,
        ]}
      >
        <View style={[styles.icon, { backgroundColor: `${color}26` }]}>
          <MaterialCommunityIcons name={icon} size={28} color={color} />
        </View>
        <View style={wide && styles.words}>
          <Txt variant="h3">{title}</Txt>
          <Txt variant="caption" color={colors.textSecondary}>
            {hint}
          </Txt>
          {children}
        </View>
        {wide && (
          <MaterialCommunityIcons
            name="chevron-right"
            size={24}
            color={colors.textMuted}
          />
        )}
      </View>
    </Pressy>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: space[5],
    gap: space[4],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderBottomWidth: 4,
  },
  wide: { flexDirection: "row", alignItems: "center" },
  words: { flex: 1 },
  icon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
});
