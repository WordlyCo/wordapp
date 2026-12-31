import { callApi } from "@/lib/api";
import { GameScreen, Loading } from "@/src/components/GameScreen";
import { GameButton, Txt } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { radius, space } from "@/src/theme";
import { FakeCard } from "@/src/types/games";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { TextInput } from "react-native-paper";

export default function WriteFakeScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  // undefined while loading, null when every word has a fake
  const [word, setWord] = useState<FakeCard | null | undefined>();
  const [text, setText] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setMessage(null);
    const { data, error } = await callApi<FakeCard | null>("/fakes/write");
    setMessage(error);
    if (!error) setWord(data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    if (!word || sending) return;
    setSending(true);
    const { data, error } = await callApi<FakeCard | null>(
      "/fakes/write",
      "POST",
      { wordId: word.wordId, definition: text }
    );
    setSending(false);
    setMessage(error ?? "Saved! Your friends will see it. Here's another.");
    if (error) return;
    setText("");
    setWord(data);
  };

  return (
    <GameScreen title="Write a fake">
      {word === undefined ? (
        <Loading error={message} onRetry={load} />
      ) : word === null ? (
        <Txt center style={styles.done}>
          You&apos;ve written a fake for every word. Impressive!
        </Txt>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Txt variant="h1">{word.word}</Txt>
            <Txt color={colors.textSecondary}>Really: {word.definition}</Txt>
          </View>
          <Txt>
            Make up a meaning your friends would believe. You get a diamond each
            time it fools one of them.
          </Txt>
          <TextInput
            mode="outlined"
            label="Your fake meaning"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={120}
          />
          {message && <Txt accessibilityLiveRegion="polite">{message}</Txt>}
          <GameButton
            title="Save fake"
            loading={sending}
            disabled={text.trim().length < 5}
            onPress={save}
          />
          <GameButton
            title="Add friends"
            icon="account-plus"
            tone="quiet"
            onPress={() => router.push("/(protected)/friends")}
          />
        </ScrollView>
      )}
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: space[5], gap: space[5] },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: space[5],
    gap: space[2],
  },
  done: { padding: space[6] },
});
