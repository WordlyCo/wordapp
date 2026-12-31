import { GameScreen, Loading } from "@/src/components/GameScreen";
import { Mascot, MascotMood } from "@/src/components/Mascot";
import {
  CountUp,
  GameButton,
  RewardBurst,
  Sheet,
  Slots,
  StatPill,
  Txt,
} from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { ClueCard } from "@/src/features/heist/components/ClueCard";
import { shareText } from "@/src/platform";
import { useWide } from "@/src/hooks/useWide";
import { useStore } from "@/src/stores/store";
import { haptics, palette, space } from "@/src/theme";
import { Heist } from "@/src/types/heist";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";

/** Long enough to see the letters land before the result covers them. */
const RESULT_DELAY = 1300;

const timeUntil = (date: string) => {
  const minutes = Math.max(
    1,
    Math.ceil((new Date(date).getTime() - Date.now()) / 60000)
  );
  return minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};

const lettersOf = (text: string) => text.replace(/[^a-z]/gi, "");

/** Newest clue first while playing, so the keyboard never covers it. */
const clueOrder = ({ clues, totalClues, finished }: Heist) => {
  const all = Array.from({ length: totalClues }, (_, index) => index);
  if (finished) return all;
  return [...all.slice(0, clues.length).reverse(), ...all.slice(clues.length)];
};

/** One square per clue, and never the word itself. */
const shareGrid = ({ clues, totalClues, solved }: Heist) =>
  "🟪".repeat(clues.length - (solved ? 1 : 0)) +
  (solved ? "💎" : "") +
  "⬜".repeat(totalClues - clues.length);

export default function HeistScreen() {
  const router = useRouter();
  const wide = useWide();
  const heist = useStore((state) => state.heist);
  const heistError = useStore((state) => state.heistError);
  const fetchHeist = useStore((state) => state.fetchHeist);
  const guessHeist = useStore((state) => state.guessHeist);
  const getMe = useStore((state) => state.getMe);

  const [guess, setGuess] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [shakes, setShakes] = useState(0);
  const [justWon, setJustWon] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [reaction, setReaction] = useState<{ mood: MascotMood; cue: number }>({
    mood: "idle",
    cue: 0,
  });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    fetchHeist();
    return () => clearTimeout(timer.current);
  }, [fetchHeist]);

  const react = (mood: MascotMood) =>
    setReaction(({ cue }) => ({ mood, cue: cue + 1 }));

  const send = async (word: string) => {
    if (sending) return;
    setSending(true);
    const error = await guessHeist(word);
    setSending(false);
    setMessage(error);
    if (error) return;

    setGuess("");
    const now = useStore.getState().heist;
    if (now?.solved) {
      react("happy");
      setJustWon(true);
      haptics.correct();
    } else if (word || now?.finished) {
      react("sad");
      setShakes((count) => count + 1);
      haptics.wrong();
      if (!now?.finished) setMessage(`Not "${word}". Here's another clue.`);
    } else {
      react("idle");
      haptics.clueFlip();
    }
    if (now?.finished) {
      getMe();
      timer.current = setTimeout(() => {
        setShowResult(true);
        if (now.solved) haptics.reward();
      }, RESULT_DELAY);
    }
  };

  if (!heist) {
    return (
      <GameScreen title="Word Heist" vault>
        <Loading
          error={heistError}
          onRetry={fetchHeist}
          color={palette.white}
        />
      </GameScreen>
    );
  }

  const mood = reaction.cue === 0 && heist.solved ? "happy" : reaction.mood;
  const cluesLeft = heist.clues.length < heist.totalClues;

  return (
    <GameScreen
      title="Word Heist"
      vault
      corner={
        <StatPill
          kind="diamonds"
          value={heist.finished ? heist.reward : heist.nextReward}
          onDark
        />
      }
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.center}>
          <Mascot mood={mood} cue={reaction.cue} size={72} />
          <Txt center color="#DDD5FF">
            {heist.finished
              ? `Next word in ${timeUntil(heist.nextAt)}`
              : "Which word opens the vault?"}
          </Txt>
        </View>
        {clueOrder(heist).map((index) => (
          <Animated.View key={index} layout={LinearTransition.duration(300)}>
            <ClueCard
              number={index + 1}
              clue={heist.clues[index]}
              onFlip={
                !heist.finished && !sending && index === heist.clues.length
                  ? () => send("")
                  : undefined
              }
              hint="Tap to turn over, 10 diamonds"
            />
          </Animated.View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        {message && (
          <Txt center color={palette.white} accessibilityLiveRegion="polite">
            {message}
          </Txt>
        )}
        <View>
          <Slots
            onDark
            label="Your guess"
            length={heist.letters}
            value={heist.solved ? (heist.word?.word ?? "") : guess}
            onChangeText={(text) => setGuess(lettersOf(text))}
            won={heist.solved}
            shakeCue={shakes}
            editable={!heist.finished}
            // There is no keyboard to cover the clues.
            autoFocus={wide}
            returnKeyType="go"
            submitBehavior="submit"
            // The field's own text, which can be ahead of `guess`.
            onSubmitEditing={(event) => {
              const word = lettersOf(event.nativeEvent.text);
              if (word.length === heist.letters) send(word);
            }}
          />
          {justWon && <RewardBurst />}
        </View>
        {heist.finished ? (
          <GameButton
            title="See the result"
            tone="white"
            onPress={() => setShowResult(true)}
          />
        ) : (
          <View style={styles.buttons}>
            {!cluesLeft && (
              <GameButton
                title="Give up"
                tone="quiet"
                disabled={sending}
                style={styles.button}
                onPress={() => send("")}
              />
            )}
            <GameButton
              title="Crack it"
              icon="lock-open-variant"
              disabled={sending || guess.length < heist.letters}
              style={styles.button}
              onPress={() => send(guess)}
            />
          </View>
        )}
      </View>

      <Sheet
        visible={showResult}
        onClose={() => setShowResult(false)}
        overlay={justWon && <RewardBurst size={220} />}
      >
        <Result
          heist={heist}
          onCollection={() => {
            setShowResult(false);
            router.dismissTo("/(protected)/(tabs)/progress");
          }}
        />
      </Sheet>
    </GameScreen>
  );
}

const Result: React.FC<{ heist: Heist; onCollection: () => void }> = ({
  heist,
  onCollection,
}) => {
  const { colors } = useAppTheme();
  const grid = shareGrid(heist);
  // Starts at nothing so the number runs up.
  const [reward, setReward] = useState(0);
  useEffect(() => setReward(heist.reward), [heist.reward]);

  const share = () =>
    shareText(
      `Word Heist ${heist.day}\n${grid}\n${
        heist.solved
          ? `Cracked with ${heist.clues.length} of ${heist.totalClues} clues.`
          : "This one got away."
      } Can you?`
    );

  return (
    <>
      <View style={styles.center}>
        <Txt variant="h2">
          {heist.solved ? "You cracked it!" : "So close! The word was"}
        </Txt>
        <Txt variant="display" color={colors.link} center>
          {heist.word?.word}
        </Txt>
        <Txt center>{heist.word?.definition}</Txt>
        {heist.solved && (
          <View
            accessible
            accessibilityLabel={`You won ${heist.reward} diamonds`}
            style={styles.reward}
          >
            <MaterialCommunityIcons
              name="diamond-stone"
              size={24}
              color={palette.ink}
            />
            <CountUp value={reward} variant="number" color={palette.ink} />
          </View>
        )}
        <Txt variant="h2" accessibilityElementsHidden>
          {grid}
        </Txt>
        <Txt center color={colors.textSecondary}>
          {heist.solvers === 1 ? "1 player" : `${heist.solvers} players`}{" "}
          cracked it today.
        </Txt>
      </View>
      <GameButton title="Share" icon="share-variant" onPress={share} />
      <GameButton
        title="See your collection"
        tone="quiet"
        onPress={onCollection}
      />
    </>
  );
};

const styles = StyleSheet.create({
  content: { padding: space[5], gap: space[4] },
  center: { alignItems: "center", gap: space[4] },
  footer: { padding: space[5], paddingTop: space[3], gap: space[5] },
  buttons: { flexDirection: "row", gap: space[4] },
  button: { flex: 1 },
  reward: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    paddingHorizontal: space[5],
    paddingVertical: space[3],
    borderRadius: 999,
    backgroundColor: palette.gold,
  },
});
