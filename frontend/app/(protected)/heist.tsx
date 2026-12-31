import { Mascot, MascotMood } from "@/src/components/Mascot";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { ClueCard } from "@/src/features/heist/components/ClueCard";
import { useStore } from "@/src/stores/store";
import { Heist } from "@/src/types/heist";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  ActivityIndicator,
  Button,
  IconButton,
  Text,
  TextInput,
} from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

const timeUntil = (date: string) => {
  const minutes = Math.max(
    1,
    Math.ceil((new Date(date).getTime() - Date.now()) / 60000)
  );
  return minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};

/** Newest clue first while playing, so the keyboard never covers it. */
const clueOrder = ({ clues, totalClues, finished }: Heist) => {
  const all = Array.from({ length: totalClues }, (_, index) => index);
  if (finished) return all;
  return [...all.slice(0, clues.length).reverse(), ...all.slice(clues.length)];
};

export default function HeistScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const heist = useStore((state) => state.heist);
  const heistError = useStore((state) => state.heistError);
  const fetchHeist = useStore((state) => state.fetchHeist);
  const guessHeist = useStore((state) => state.guessHeist);
  const getMe = useStore((state) => state.getMe);

  const [guess, setGuess] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [reaction, setReaction] = useState<{ mood: MascotMood; cue: number }>({
    mood: "idle",
    cue: 0,
  });

  useEffect(() => {
    fetchHeist();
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
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (word || now?.finished) {
      react("sad");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      if (!now?.finished) setMessage(`Not "${word}". Here's another clue.`);
    } else {
      react("idle");
      Haptics.selectionAsync();
    }
    if (now?.finished) getMe();
  };

  const mood =
    reaction.cue === 0 && heist?.solved ? "happy" : reaction.mood;

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={styles.header}>
        <IconButton
          icon="arrow-left"
          accessibilityLabel="Back"
          onPress={() => router.back()}
        />
        <Text style={[styles.title, { color: colors.onBackground }]}>
          Word Heist
        </Text>
        <View style={styles.headerSpace} />
      </View>

      {!heist ? (
        <View style={styles.center}>
          {heistError ? (
            <>
              <Text style={{ color: colors.onBackground }}>{heistError}</Text>
              <Button mode="contained" onPress={fetchHeist}>
                Try again
              </Button>
            </>
          ) : (
            <ActivityIndicator color={colors.primary} />
          )}
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.screen}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.center}>
              <Mascot mood={mood} cue={reaction.cue} size={72} />
            </View>

            {heist.finished ? (
              <Result heist={heist} />
            ) : (
              <Text style={[styles.intro, { color: colors.onBackground }]}>
                Crack it now for {heist.nextReward} diamonds
              </Text>
            )}

            {clueOrder(heist).map((index) => (
              <ClueCard
                key={`${index}-${heist.clues[index] ? "open" : "locked"}`}
                number={index + 1}
                clue={heist.clues[index]}
              />
            ))}
          </ScrollView>

          {heist.finished ? (
            <View style={styles.footer}>
              <Button
                mode="contained"
                onPress={() => router.replace("/(protected)/(tabs)/progress")}
              >
                See your collection
              </Button>
            </View>
          ) : (
            <View style={styles.footer}>
              {message && (
                <Text
                  accessibilityLiveRegion="polite"
                  style={[styles.message, { color: colors.onBackground }]}
                >
                  {message}
                </Text>
              )}
              <TextInput
                mode="outlined"
                label="Your guess"
                value={guess}
                onChangeText={setGuess}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                maxLength={100}
                returnKeyType="go"
                submitBehavior="submit"
                onSubmitEditing={() => guess.trim() && send(guess.trim())}
              />
              <View style={styles.buttons}>
                <Button
                  mode="outlined"
                  style={styles.button}
                  disabled={sending}
                  onPress={() => send("")}
                >
                  {heist.clues.length < heist.totalClues
                    ? "Next clue"
                    : "Give up"}
                </Button>
                <Button
                  mode="contained"
                  style={styles.button}
                  disabled={sending || !guess.trim()}
                  onPress={() => send(guess.trim())}
                >
                  Guess
                </Button>
              </View>
            </View>
          )}
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const Result: React.FC<{ heist: Heist }> = ({ heist }) => {
  const { colors } = useAppTheme();
  const color = colors.onBackground;
  return (
    <View style={styles.result}>
      <Text style={{ color }}>
        {heist.solved ? "You cracked it!" : "It got away. The word was"}
      </Text>
      <Text style={[styles.word, { color: colors.primary }]}>
        {heist.word?.word}
      </Text>
      <Text style={[styles.definition, { color }]}>
        {heist.word?.definition}
      </Text>
      {heist.solved && (
        <Text style={[styles.reward, { color }]}>+{heist.reward} diamonds</Text>
      )}
      <Text style={{ color: colors.onSurfaceVariant }}>
        {heist.solvers === 1 ? "1 player" : `${heist.solvers} players`} cracked
        it today. Next word in {timeUntil(heist.nextAt)}.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center" },
  headerSpace: { width: 52 },
  title: { flex: 1, textAlign: "center", fontSize: 20, fontWeight: "800" },
  center: { alignItems: "center", gap: 16, paddingVertical: 12 },
  content: { paddingHorizontal: 16, paddingBottom: 16, gap: 10 },
  intro: { textAlign: "center", fontSize: 16, fontWeight: "600" },
  footer: { padding: 16, paddingTop: 8, gap: 10 },
  message: { textAlign: "center" },
  buttons: { flexDirection: "row", gap: 12 },
  button: { flex: 1 },
  result: { alignItems: "center", gap: 6, paddingBottom: 8 },
  word: { fontSize: 34, lineHeight: 42, fontWeight: "900" },
  definition: { fontSize: 16, textAlign: "center" },
  reward: { fontSize: 18, fontWeight: "800" },
});
