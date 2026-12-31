import { callApi } from "@/lib/api";
import { Confetti } from "@/src/components/Confetti";
import { GameScreen, Loading } from "@/src/components/GameScreen";
import { Mascot, MascotMood } from "@/src/components/Mascot";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useStore } from "@/src/stores/store";
import { Duel, ScoredSentence } from "@/src/types/games";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Button, ProgressBar, Text, TextInput } from "react-native-paper";

const SECONDS = 60;

const MOODS: Record<NonNullable<Duel["result"]>, MascotMood> = {
  won: "happy",
  lost: "sad",
  draw: "idle",
};

const headline = (duel: Duel) => {
  if (duel.result === "won") return `You won! +${duel.reward} diamonds`;
  if (duel.result === "lost") return `${duel.opponent} won this one`;
  if (duel.result === "draw") return `A draw! +${duel.reward} diamonds each`;
  return `Waiting for ${duel.opponent}`;
};

export default function DuelScreen() {
  const { colors } = useAppTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const getMe = useStore((state) => state.getMe);
  const [duel, setDuel] = useState<Duel | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const busy = useRef(false);

  const load = useCallback(async () => {
    setMessage(null);
    const { data, error } = await callApi<Duel>(`/duels/${id}`);
    setMessage(error);
    if (data) setDuel(data);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const send = async () => {
    if (busy.current) return;
    busy.current = true;
    setSecondsLeft(null);
    setSending(true);
    const { data, error } = await callApi<Duel>(
      `/duels/${id}/sentence`,
      "POST",
      { sentence: text.trim() }
    );
    busy.current = false;
    setSending(false);
    setMessage(error);
    if (!data) return;
    setDuel(data);
    getMe();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  useEffect(() => {
    if (secondsLeft === null) return;
    if (secondsLeft > 0) {
      const timer = setTimeout(() => setSecondsLeft(secondsLeft - 1), 1000);
      return () => clearTimeout(timer);
    }
    if (text.trim()) {
      send();
    } else {
      setSecondsLeft(null);
      setMessage("Time's up! Have another go.");
    }
    // Only the clock may trigger this, not each typed letter.
  }, [secondsLeft]);

  if (!duel) {
    return (
      <GameScreen title="Sentence Duel" back>
        <Loading error={message} onRetry={load} />
      </GameScreen>
    );
  }

  const writing = secondsLeft !== null || sending || text !== "";

  return (
    <GameScreen title={`You vs ${duel.opponent}`}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[styles.card, { backgroundColor: colors.primaryContainer }]}
        >
          <Text style={[styles.word, { color: colors.onPrimaryContainer }]}>
            {duel.word}
          </Text>
          <Text style={[styles.center, { color: colors.onPrimaryContainer }]}>
            {duel.definition}
          </Text>
        </View>

        {duel.mine ? (
          <>
            <View style={styles.outcome}>
              <Mascot
                mood={duel.result ? MOODS[duel.result] : "idle"}
                size={72}
              />
              <Text style={[styles.headline, { color: colors.onBackground }]}>
                {headline(duel)}
              </Text>
            </View>
            <Scored name="You" scored={duel.mine} />
            {duel.theirs && (
              <Scored name={duel.opponent} scored={duel.theirs} />
            )}
          </>
        ) : writing ? (
          <>
            {secondsLeft !== null && (
              <View style={styles.timer}>
                <View style={styles.barSpace}>
                  <ProgressBar
                    progress={secondsLeft / SECONDS}
                    color={secondsLeft <= 10 ? colors.error : colors.primary}
                    style={styles.bar}
                  />
                </View>
                <Text style={{ color: colors.onBackground }}>
                  {secondsLeft}
                </Text>
              </View>
            )}
            <TextInput
              mode="outlined"
              label={`A sentence with "${duel.word}"`}
              value={text}
              onChangeText={setText}
              multiline
              autoFocus
              maxLength={200}
              editable={!sending}
            />
            {message && (
              <Text
                accessibilityLiveRegion="polite"
                style={[styles.center, { color: colors.onBackground }]}
              >
                {message}
              </Text>
            )}
            <Button
              mode="contained"
              loading={sending}
              disabled={sending || !text.trim()}
              onPress={send}
            >
              {sending ? "The judge is reading" : "Send"}
            </Button>
          </>
        ) : (
          <>
            <Text style={[styles.center, { color: colors.onBackground }]}>
              {message ??
                `Write the best sentence you can with this word. You get ${SECONDS} seconds.`}
            </Text>
            <Button
              mode="contained"
              onPress={() => {
                setMessage(null);
                setSecondsLeft(SECONDS);
              }}
            >
              Start
            </Button>
            <Text style={[styles.note, { color: colors.onSurfaceVariant }]}>
              OpenAI scores your sentence, so leave out personal details.
            </Text>
          </>
        )}
      </ScrollView>
      {duel.result === "won" && <Confetti />}
    </GameScreen>
  );
}

const Scored: React.FC<{ name: string; scored: ScoredSentence }> = ({
  name,
  scored,
}) => {
  const { colors } = useAppTheme();
  return (
    <View
      accessible
      style={[styles.scored, { backgroundColor: colors.surfaceVariant }]}
    >
      <View style={styles.scoredTop}>
        <Text style={[styles.name, { color: colors.onSurface }]}>{name}</Text>
        <Text style={[styles.score, { color: colors.onSurface }]}>
          {scored.score}
        </Text>
      </View>
      <Text style={[styles.sentence, { color: colors.onSurface }]}>
        {scored.sentence}
      </Text>
      <Text style={{ color: colors.onSurfaceVariant }}>{scored.reason}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16 },
  card: { borderRadius: 24, padding: 20, alignItems: "center", gap: 4 },
  word: { fontSize: 32, lineHeight: 40, fontWeight: "900" },
  center: { textAlign: "center" },
  note: { textAlign: "center", fontSize: 12 },
  timer: { flexDirection: "row", alignItems: "center", gap: 10 },
  barSpace: { flex: 1 },
  bar: { height: 10, borderRadius: 5 },
  outcome: { alignItems: "center", gap: 10 },
  headline: { fontSize: 20, fontWeight: "800", textAlign: "center" },
  scored: { borderRadius: 16, padding: 14, gap: 4 },
  scoredTop: { flexDirection: "row", alignItems: "center" },
  name: { flex: 1, fontWeight: "700" },
  score: { fontSize: 24, lineHeight: 30, fontWeight: "900" },
  sentence: { fontSize: 16, lineHeight: 22 },
});
