import { callApi } from "@/lib/api";
import { GameScreen, Loading } from "@/src/components/GameScreen";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { FakeCard } from "@/src/types/games";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Button, Text, TextInput } from "react-native-paper";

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
        <Text style={[styles.done, { color: colors.onBackground }]}>
          You've written a fake for every word. Impressive!
        </Text>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[styles.card, { backgroundColor: colors.primaryContainer }]}
          >
            <Text style={[styles.word, { color: colors.onPrimaryContainer }]}>
              {word.word}
            </Text>
            <Text style={{ color: colors.onPrimaryContainer }}>
              Really: {word.definition}
            </Text>
          </View>
          <Text style={{ color: colors.onBackground }}>
            Make up a meaning your friends would believe. You get a diamond each
            time it fools one of them.
          </Text>
          <TextInput
            mode="outlined"
            label="Your fake meaning"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={120}
          />
          {message && (
            <Text
              accessibilityLiveRegion="polite"
              style={{ color: colors.onBackground }}
            >
              {message}
            </Text>
          )}
          <Button
            mode="contained"
            disabled={sending || text.trim().length < 5}
            onPress={save}
          >
            Save fake
          </Button>
          <Button onPress={() => router.push("/(protected)/friends")}>
            Add friends
          </Button>
        </ScrollView>
      )}
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14 },
  card: { borderRadius: 20, padding: 18, gap: 4 },
  word: { fontSize: 28, lineHeight: 36, fontWeight: "900" },
  done: { textAlign: "center", padding: 24 },
});
