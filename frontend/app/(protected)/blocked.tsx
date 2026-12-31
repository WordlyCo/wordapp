import { callApi } from "@/lib/api";
import { GameScreen, Loading } from "@/src/components/GameScreen";
import { UserAvatar } from "@/src/components/UserAvatar";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { fonts } from "@/src/theme";
import { Friend } from "@/src/types/games";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Button, Text } from "react-native-paper";

export default function BlockedPlayersScreen() {
  const { colors } = useAppTheme();
  const [players, setPlayers] = useState<Friend[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (...request: Parameters<typeof callApi>) => {
    setBusy(true);
    const { data, error } = await callApi<Friend[]>(...request);
    setBusy(false);
    setMessage(error);
    if (data) setPlayers(data);
  }, []);

  const load = useCallback(() => {
    run("/safety/blocks");
  }, [run]);
  useFocusEffect(load);

  return (
    <GameScreen title="Blocked players" back>
      {!players ? (
        <Loading error={message} onRetry={load} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {players.map((player) => (
            <View
              key={player.id}
              style={[styles.row, { backgroundColor: colors.surface }]}
            >
              <UserAvatar path={player.profilePictureUrl} size={40} />
              <Text
                numberOfLines={1}
                style={[styles.name, { color: colors.onSurface }]}
              >
                {player.username}
              </Text>
              <Button
                disabled={busy}
                onPress={() => run(`/safety/blocks/${player.id}`, "DELETE")}
              >
                Unblock
              </Button>
            </View>
          ))}
          <Text style={[styles.message, { color: colors.onSurfaceVariant }]}>
            {message ??
              (players.length === 0
                ? "You haven't blocked anyone."
                : "Unblocking doesn't make you friends again.")}
          </Text>
        </ScrollView>
      )}
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 14,
    paddingLeft: 10,
    minHeight: 56,
  },
  name: { flex: 1, fontFamily: fonts.bold, fontSize: 16 },
  message: { textAlign: "center" },
});
