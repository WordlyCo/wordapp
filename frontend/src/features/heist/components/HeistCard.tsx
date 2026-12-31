import { GameButton, Pressy, Txt } from "@/src/components/ui";
import { useStore } from "@/src/stores/store";
import { gradients, palette, radius, space } from "@/src/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback } from "react";
import { StyleSheet, View } from "react-native";

/** Today's Word Heist, the biggest thing on Home. */
export const HeistCard: React.FC = () => {
  const router = useRouter();
  const heist = useStore((state) => state.heist);
  const fetchHeist = useStore((state) => state.fetchHeist);
  const open = () => router.push("/(protected)/heist");

  useFocusEffect(
    useCallback(() => {
      fetchHeist();
    }, [fetchHeist])
  );

  let message = "One secret word a day. Crack it from the clues.";
  if (heist?.finished) {
    message = heist.solved
      ? `You cracked "${heist.word?.word}". New word tomorrow.`
      : `It was "${heist.word?.word}". New word tomorrow.`;
  } else if (heist) {
    message = `${heist.letters} letters. ${heist.nextReward} diamonds if you crack it now.`;
  }

  return (
    <Pressy accessibilityLabel="Word Heist" accessibilityHint={message} onPress={open}>
      <LinearGradient
        colors={gradients.heist}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
      >
        <MaterialCommunityIcons
          name="safe-square"
          size={170}
          color="#FFFFFF12"
          style={styles.backdrop}
        />
        <View style={styles.words}>
          <Txt variant="caption" color="#C9BFFF">
            TODAY&apos;S WORD
          </Txt>
          <Txt variant="h1" color={palette.white}>
            Word Heist
          </Txt>
          <Txt color="#DDD5FF">{message}</Txt>
        </View>
        <GameButton
          title={heist?.finished ? "See the clues" : "Crack it"}
          icon={heist?.finished ? "check-circle" : "lock-open-variant"}
          tone="white"
          onPress={open}
        />
      </LinearGradient>
    </Pressy>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: space[6],
    gap: space[5],
    borderRadius: radius.xl,
    overflow: "hidden",
  },
  backdrop: { position: "absolute", right: -30, top: -24 },
  words: { gap: space[2], paddingRight: space[8] },
});
