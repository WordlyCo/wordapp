import { Bar, GameButton, Pressy, Sheet, Txt } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useWide } from "@/src/hooks/useWide";
import {
  CardLevel,
  cardLevel,
  cardPoints,
  MAX_POINTS,
} from "@/src/features/progress/level";
import { gradients, haptics, palette, radius, space } from "@/src/theme";
import { Word } from "@/src/types/words";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Speech from "expo-speech";
import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

const RINGS: Record<CardLevel, readonly [string, string]> = {
  New: ["#CFC8E6", "#A79FC6"],
  Bronze: ["#EDB78F", palette.bronze],
  Silver: ["#E3E9F3", "#93A2BA"],
  Gold: gradients.reward,
};

const NEXT: Record<CardLevel, string> = {
  New: "Get it right once to earn bronze.",
  Bronze: "Keep practicing to reach silver.",
  Silver: "Nearly there. Gold is next.",
  Gold: "Gold! You really know this one.",
};

const Shimmer = () => {
  const position = useSharedValue(0);
  const still = useReducedMotion();
  useEffect(() => {
    position.value = withRepeat(
      withDelay(1800, withTiming(1, { duration: 900 })),
      -1
    );
  }, [position]);
  const style = useAnimatedStyle(() => ({
    left: `${-60 + position.value * 200}%`,
  }));
  if (still) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.shimmer, style]}>
      <LinearGradient
        colors={["#FFC23D00", "#FFC23D66", "#FFC23D00"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
};

const Tier: React.FC<{ level: CardLevel }> = ({ level }) => (
  <LinearGradient colors={RINGS[level]} style={styles.tier}>
    <MaterialCommunityIcons
      name={level === "New" ? "star-outline" : "star"}
      size={14}
      color={palette.ink}
    />
    <Txt variant="caption" color={palette.ink}>
      {level}
    </Txt>
  </LinearGradient>
);

interface WordCardProps {
  item: Word;
  /** Spins once, because it reached a better tier since you last looked. */
  leveledUp?: boolean;
}

/** One word in the collection, in a ring of its tier. Tap for the meaning. */
export const WordCard: React.FC<WordCardProps> = ({ item, leveledUp }) => {
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);
  const wide = useWide();
  const spin = useSharedValue(0);
  const points = cardPoints(item);
  const level = cardLevel(points);

  useEffect(() => {
    if (!leveledUp) return;
    spin.value = 0;
    spin.value = withDelay(350, withTiming(360, { duration: 900 }));
    haptics.reward();
  }, [leveledUp, spin]);
  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { rotateY: `${spin.value}deg` }],
  }));

  const progress = (
    <View style={styles.points}>
      <Bar
        progress={points / MAX_POINTS}
        color={level === "New" ? colors.textMuted : RINGS[level][1]}
        height={6}
      />
      <Txt variant="caption" color={colors.textSecondary}>
        {points} of {MAX_POINTS}
      </Txt>
    </View>
  );

  return (
    <>
      <Pressy
        accessibilityLabel={`${item.word}, ${level} card, ${points} of ${MAX_POINTS} points`}
        accessibilityHint="Shows the meaning"
        onPress={() => setOpen(true)}
        style={wide ? styles.quarter : styles.cell}
      >
        <Animated.View style={spinStyle}>
          <LinearGradient colors={RINGS[level]} style={styles.ring}>
            <View style={[styles.face, { backgroundColor: colors.surface }]}>
              {level === "Gold" && <Shimmer />}
              <Tier level={level} />
              <View>
                <Txt
                  variant="h2"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.6}
                >
                  {item.word}
                </Txt>
                <Txt variant="caption" color={colors.textSecondary}>
                  {item.partOfSpeech}
                </Txt>
              </View>
              {progress}
            </View>
          </LinearGradient>
        </Animated.View>
      </Pressy>

      <Sheet visible={open} onClose={() => setOpen(false)}>
        <Tier level={level} />
        <View>
          <Txt variant="display">{item.word}</Txt>
          <Txt color={colors.textSecondary}>{item.partOfSpeech}</Txt>
        </View>
        <Txt>{item.definition}</Txt>
        {item.examples?.[0] && (
          <Txt color={colors.textSecondary}>“{item.examples[0]}”</Txt>
        )}
        {item.synonyms?.length > 0 && (
          <Txt color={colors.textSecondary}>
            Close to: {item.synonyms.join(", ")}
          </Txt>
        )}
        {progress}
        <Txt variant="caption" color={colors.textSecondary}>
          {NEXT[level]}
        </Txt>
        <GameButton
          title="Hear it"
          icon="volume-high"
          onPress={() => Speech.speak(item.word, { language: "en", rate: 0.8 })}
        />
      </Sheet>
    </>
  );
};

const styles = StyleSheet.create({
  // Half the row, so the last card stays the same size when it's alone.
  cell: { width: "48.2%" },
  quarter: { width: "23.8%" },
  ring: { padding: 3, borderRadius: radius.lg },
  face: {
    minHeight: 150,
    padding: space[4],
    gap: space[3],
    justifyContent: "space-between",
    borderRadius: radius.lg - 3,
    overflow: "hidden",
  },
  shimmer: { position: "absolute", top: 0, bottom: 0, width: "50%" },
  tier: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: space[2],
    paddingHorizontal: space[3],
    paddingVertical: space[1],
    borderRadius: radius.pill,
  },
  points: { gap: space[2] },
});
