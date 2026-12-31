import { Txt } from "@/src/components/ui";
import { motion, palette, radius, space } from "@/src/theme";
import { HeistClue } from "@/src/types/heist";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

const LABELS: Record<HeistClue["kind"], string> = {
  opposite: "It's the opposite of",
  similar: "It's close to",
  sentence: "In a sentence",
  meaning: "It means",
  letters: "The letters",
};

interface ClueCardProps {
  number: number;
  /** Missing while the card is still face down. */
  clue?: HeistClue;
  /** Set on the card that can be turned over now. */
  onFlip?: () => void;
  hint?: string;
}

/** A clue that turns over in 3D when it's revealed. */
export const ClueCard: React.FC<ClueCardProps> = ({
  number,
  clue,
  onFlip,
  hint,
}) => {
  const open = Boolean(clue);
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    turn.value = withSpring(open ? 1 : 0, motion.springSoft);
  }, [open, turn]);

  const backStyle = useAnimatedStyle(() => ({
    opacity: turn.value < 0.5 ? 1 : 0,
    transform: [
      { perspective: 900 },
      { rotateX: `${interpolate(turn.value, [0, 1], [0, 180])}deg` },
    ],
  }));
  const frontStyle = useAnimatedStyle(() => ({
    opacity: turn.value < 0.5 ? 0 : 1,
    transform: [
      { perspective: 900 },
      { rotateX: `${interpolate(turn.value, [0, 1], [180, 360])}deg` },
    ],
  }));

  return (
    <Pressable
      accessible
      accessibilityRole={onFlip && "button"}
      accessibilityLabel={
        clue
          ? `${LABELS[clue.kind]} ${clue.text}`
          : `Clue ${number}, ${onFlip ? hint : "locked"}`
      }
      disabled={!onFlip}
      onPress={onFlip}
    >
      {clue && (
        <Animated.View style={[styles.card, styles.front, frontStyle]}>
          <Txt variant="caption" color="#5E5878">
            {LABELS[clue.kind]}
          </Txt>
          <Txt variant="h3" color={palette.ink}>
            {clue.text}
          </Txt>
        </Animated.View>
      )}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.card,
          styles.back,
          onFlip && styles.next,
          open && StyleSheet.absoluteFill,
          backStyle,
        ]}
      >
        <MaterialCommunityIcons
          name={onFlip ? "rotate-3d-variant" : "lock"}
          size={20}
          color={onFlip ? palette.white : "#B8B0D9"}
        />
        <View style={styles.words}>
          <Txt variant="h3" color={onFlip ? palette.white : "#B8B0D9"}>
            Clue {number}
          </Txt>
        </View>
        {onFlip && (
          <Txt variant="caption" color="#DDD5FF">
            {hint}
          </Txt>
        )}
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: { minHeight: 56, borderRadius: radius.md, padding: space[4] },
  front: { backgroundColor: palette.white, gap: space[1] },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
    backgroundColor: "#FFFFFF14",
    borderWidth: 1,
    borderColor: "#FFFFFF26",
  },
  next: { backgroundColor: "#6C4CF1AA", borderColor: "#B3A4FF" },
  words: { flex: 1 },
});
