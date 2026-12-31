import { IconName, Pressy, Txt } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { haptics, palette, radius, space } from "@/src/theme";
import { WordList } from "@/src/types/lists";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import {
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";

export const listIcon = (name: string | undefined): IconName =>
  name && name in MaterialCommunityIcons.glyphMap
    ? (name as IconName)
    : "book-open-page-variant";

export const listFacts = (list: WordList, wordCount = list.wordCount) => {
  const level = list.difficultyLevel;
  return [
    `${wordCount} ${wordCount === 1 ? "word" : "words"}`,
    level.charAt(0).toUpperCase() + level.slice(1).toLowerCase(),
    ...(list.categories ?? []),
  ].join(" · ");
};

interface WordListCardProps {
  list: WordList;
  onPress: () => void;
  /** The round button on the right. */
  action: {
    icon: IconName;
    label: string;
    on: boolean;
    color: string;
    onPress: () => void;
  };
  style?: StyleProp<ViewStyle>;
}

export const WordListCard: React.FC<WordListCardProps> = ({
  list,
  onPress,
  action,
  style,
}) => {
  const { colors } = useAppTheme();
  return (
    <View style={style}>
      <Pressy
        accessibilityLabel={list.name}
        accessibilityHint={list.description}
        onPress={onPress}
        scaleTo={0.98}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.icon}>
            <MaterialCommunityIcons
              name={listIcon(list.iconName)}
              size={26}
              color={colors.primary}
            />
          </View>
          <View style={styles.words}>
            <Txt variant="h3">{list.name}</Txt>
            <Txt color={colors.textSecondary}>{list.description}</Txt>
            <Txt variant="caption" color={colors.textSecondary}>
              {listFacts(list)}
            </Txt>
          </View>
        </View>
      </Pressy>
      {/* Beside the card, not in it, so screen readers can reach both. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={action.label}
        accessibilityState={{ selected: action.on }}
        onPress={() => {
          haptics.tap();
          action.onPress();
        }}
        style={[
          styles.action,
          {
            backgroundColor: action.on ? action.color : colors.surfaceAlt,
          },
        ]}
      >
        <MaterialCommunityIcons
          name={action.icon}
          size={24}
          color={action.on ? palette.ink : colors.link}
        />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    gap: space[4],
    padding: space[5],
    paddingRight: 72,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderBottomWidth: 4,
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: `${palette.violet}26`,
  },
  words: { flex: 1, gap: space[2] },
  action: {
    position: "absolute",
    top: space[5],
    right: space[5],
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
});
