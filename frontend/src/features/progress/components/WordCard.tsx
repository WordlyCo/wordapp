import {
  CardLevel,
  cardLevel,
  cardPoints,
  MAX_POINTS,
} from "@/src/features/progress/level";
import { Word } from "@/src/types/words";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Speech from "expo-speech";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { IconButton, ProgressBar, Text } from "react-native-paper";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

const INK = "#1f2937";
const LOOKS: Record<CardLevel, [string, string]> = {
  New: ["#f3f4f6", "#d1d5db"],
  Bronze: ["#f6d5b8", "#dd9f6b"],
  Silver: ["#f1f5f9", "#a9b8cb"],
  Gold: ["#fff0b3", "#f5bd2e"],
};

const Shine = () => {
  const position = useSharedValue(0);
  useEffect(() => {
    position.value = withRepeat(
      withDelay(1800, withTiming(1, { duration: 900 })),
      -1
    );
  }, [position]);
  const style = useAnimatedStyle(() => ({
    left: `${-60 + position.value * 200}%`,
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.shine, style]}>
      <LinearGradient
        colors={["#ffffff00", "#ffffffaa", "#ffffff00"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
};

/** One word in the collection. Tap it to read what the word means. */
export const WordCard: React.FC<{ item: Word }> = ({ item }) => {
  const [open, setOpen] = useState(false);
  const points = cardPoints(item);
  const level = cardLevel(points);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.word}, ${level} card, ${points} of ${MAX_POINTS} points`}
      accessibilityHint={open ? undefined : "Shows the meaning"}
      onPress={() => setOpen(!open)}
      style={styles.card}
    >
      <LinearGradient colors={LOOKS[level]} style={StyleSheet.absoluteFill} />
      {level === "Gold" && <Shine />}
      {open ? (
        <Animated.View key="back" entering={FadeIn} style={styles.face}>
          <Text style={styles.definition} numberOfLines={6}>
            {item.definition}
          </Text>
          <IconButton
            icon="volume-high"
            size={20}
            iconColor={INK}
            accessibilityLabel={`Hear ${item.word}`}
            style={styles.speak}
            onPress={() => Speech.speak(item.word, { language: "en", rate: 0.8 })}
          />
        </Animated.View>
      ) : (
        <Animated.View key="front" entering={FadeIn} style={styles.face}>
          <View style={styles.level}>
            <MaterialCommunityIcons
              name={level === "New" ? "star-outline" : "star"}
              size={14}
              color={INK}
            />
            <Text style={styles.small}>{level}</Text>
          </View>
          <View>
            <Text
              style={styles.word}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
            >
              {item.word}
            </Text>
            <Text style={styles.small}>{item.partOfSpeech}</Text>
          </View>
          <View style={styles.points}>
            <ProgressBar
              progress={points / MAX_POINTS}
              color={INK}
              style={styles.bar}
            />
            <Text style={styles.small}>
              {points}/{MAX_POINTS}
            </Text>
          </View>
        </Animated.View>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    // Keeps the last card half-width when the number of cards is odd.
    maxWidth: "48.2%",
    height: 150,
    borderRadius: 18,
    overflow: "hidden",
  },
  face: { flex: 1, padding: 14, justifyContent: "space-between" },
  shine: { position: "absolute", top: 0, bottom: 0, width: "50%" },
  level: { flexDirection: "row", alignItems: "center", gap: 4 },
  word: { color: INK, fontSize: 22, lineHeight: 28, fontWeight: "800" },
  small: { color: INK, fontSize: 12, fontWeight: "600" },
  definition: { color: INK, fontSize: 14, lineHeight: 19 },
  speak: { margin: 0, alignSelf: "flex-end" },
  points: { gap: 4 },
  bar: { height: 6, borderRadius: 3, backgroundColor: "#ffffff99" },
});
