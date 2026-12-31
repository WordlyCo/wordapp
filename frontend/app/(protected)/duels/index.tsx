import { callApi } from "@/lib/api";
import { GameScreen, Loading } from "@/src/components/GameScreen";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { Duel, Duels, Friend, Friends } from "@/src/types/games";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Button, Text } from "react-native-paper";

const status = (duel: Duel) => {
  if (duel.result === "won") return `You won! +${duel.reward} diamonds`;
  if (duel.result === "lost") return "They won this one";
  if (duel.result === "draw") return `A draw. +${duel.reward} diamonds`;
  return duel.mine ? "Waiting for them" : "Your turn";
};

export default function DuelsScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const [duels, setDuels] = useState<Duels | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    const [duelReply, friendReply] = await Promise.all([
      callApi<Duels>("/duels/"),
      callApi<Friends>("/friends/"),
    ]);
    setMessage(duelReply.error ?? friendReply.error);
    if (duelReply.data) setDuels(duelReply.data);
    if (friendReply.data) setFriends(friendReply.data.friends);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const open = (id: number) =>
    router.push({ pathname: "/(protected)/duels/[id]", params: { id } });

  const start = async (friend: Friend) => {
    setStarting(true);
    const { data, error } = await callApi<Duel>("/duels/", "POST", {
      friendId: friend.id,
    });
    setStarting(false);
    setMessage(error);
    if (data) open(data.id);
  };

  if (!duels) {
    return (
      <GameScreen title="Sentence Duel" back>
        <Loading error={message} onRetry={load} />
      </GameScreen>
    );
  }

  const busyWith = new Set(
    duels.duels.filter((duel) => !duel.result).map((duel) => duel.opponent)
  );
  const free = friends.filter((friend) => !busyWith.has(friend.username));

  return (
    <GameScreen title="Sentence Duel" back>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.center, { color: colors.onBackground }]}>
          {duels.available
            ? `Same word, two sentences. The best one wins. You have ${duels.sentencesLeft} left today.`
            : "Sentence Duel opens soon."}
        </Text>
        {message && (
          <Text style={[styles.center, { color: colors.onBackground }]}>
            {message}
          </Text>
        )}

        {duels.available && (
          <>
            {free.map((friend) => (
              <Button
                key={friend.id}
                mode="contained"
                icon="sword-cross"
                disabled={starting}
                onPress={() => start(friend)}
              >
                Duel {friend.username}
              </Button>
            ))}
            {friends.length === 0 && (
              <Button
                mode="contained"
                onPress={() => router.push("/(protected)/friends")}
              >
                Add a friend to duel
              </Button>
            )}
          </>
        )}

        {duels.duels.map((duel) => (
          <Pressable
            key={duel.id}
            accessibilityRole="button"
            onPress={() => open(duel.id)}
            style={[
              styles.row,
              {
                backgroundColor:
                  duel.result || duel.mine
                    ? colors.surfaceVariant
                    : colors.primaryContainer,
              },
            ]}
          >
            <View style={styles.words}>
              <Text style={[styles.word, { color: colors.onSurface }]}>
                {duel.word}
              </Text>
              <Text style={{ color: colors.onSurface }}>
                vs {duel.opponent} · {status(duel)}
              </Text>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={24}
              color={colors.onSurface}
            />
          </Pressable>
        ))}
      </ScrollView>
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  center: { textAlign: "center" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    padding: 14,
  },
  words: { flex: 1, gap: 2 },
  word: { fontSize: 18, fontWeight: "800" },
});
