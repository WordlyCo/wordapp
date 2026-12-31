import { callApi } from "@/lib/api";
import { GameScreen, Loading } from "@/src/components/GameScreen";
import { PlayerMenu } from "@/src/components/PlayerMenu";
import { GameButton } from "@/src/components/ui";
import { UserAvatar } from "@/src/components/UserAvatar";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useStore } from "@/src/stores/store";
import { Friend, Friends } from "@/src/types/games";
import { fonts } from "@/src/theme";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import { Alert, ScrollView, Share, StyleSheet, View } from "react-native";
import { Button, IconButton, Text, TextInput } from "react-native-paper";

export default function FriendsScreen() {
  const { colors } = useAppTheme();
  const username = useStore((state) => state.user?.username);
  const [lists, setLists] = useState<Friends | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (...request: Parameters<typeof callApi>) => {
    setBusy(true);
    const { data, error } = await callApi<Friends>(...request);
    setBusy(false);
    setMessage(error);
    if (data) setLists(data);
    return !error;
  }, []);

  const load = useCallback(() => {
    run("/friends/");
  }, [run]);
  useFocusEffect(load);

  const add = async () => {
    const wanted = name.trim();
    if (!wanted || busy) return;
    if (await run("/friends/", "POST", { username: wanted })) {
      setName("");
      setMessage(`Done! ${wanted} is on your list.`);
    }
  };

  const remove = (friend: Friend) =>
    Alert.alert(
      `Remove ${friend.username}?`,
      "You won't see each other's fakes any more.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => run(`/friends/${friend.id}`, "DELETE"),
        },
      ]
    );

  const section = (
    title: string,
    people: Friend[],
    actions: (friend: Friend) => React.ReactNode
  ) =>
    people.length > 0 && (
      <View style={styles.section}>
        <Text style={[styles.heading, { color: colors.onBackground }]}>
          {title}
        </Text>
        {people.map((friend) => (
          <View
            key={friend.id}
            style={[styles.row, { backgroundColor: colors.surface }]}
          >
            <UserAvatar path={friend.profilePictureUrl} size={40} />
            <Text
              numberOfLines={1}
              style={[styles.name, { color: colors.onSurface }]}
            >
              {friend.username}
            </Text>
            {actions(friend)}
            <PlayerMenu player={friend} onBlocked={load} />
          </View>
        ))}
      </View>
    );

  return (
    <GameScreen title="Friends" back>
      {!lists ? (
        <Loading error={message} onRetry={load} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.row}>
            <Text style={[styles.name, { color: colors.onBackground }]}>
              You are {username}
            </Text>
            <Button
              icon="share-variant"
              onPress={() =>
                Share.share({
                  message: `Add me on WordApp! My username is ${username}`,
                })
              }
            >
              Share
            </Button>
          </View>
          <TextInput
            mode="outlined"
            label="Friend's username"
            value={name}
            onChangeText={setName}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={50}
            returnKeyType="send"
            onSubmitEditing={add}
          />
          <GameButton
            title="Send request"
            icon="account-plus"
            disabled={busy || !name.trim()}
            onPress={add}
          />
          {message && (
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.message, { color: colors.onBackground }]}
            >
              {message}
            </Text>
          )}

          {section("Want to be friends", lists.incoming, (friend) => (
            <>
              <Button
                disabled={busy}
                onPress={() => run(`/friends/${friend.id}/accept`, "POST")}
              >
                Accept
              </Button>
              <IconButton
                icon="close"
                accessibilityLabel={`Decline ${friend.username}`}
                disabled={busy}
                onPress={() => run(`/friends/${friend.id}`, "DELETE")}
              />
            </>
          ))}
          {section("Friends", lists.friends, (friend) => (
            <IconButton
              icon="account-remove"
              accessibilityLabel={`Remove ${friend.username}`}
              disabled={busy}
              onPress={() => remove(friend)}
            />
          ))}
          {section("Waiting for an answer", lists.outgoing, (friend) => (
            <Button
              disabled={busy}
              onPress={() => run(`/friends/${friend.id}`, "DELETE")}
            >
              Take back
            </Button>
          ))}
          {lists.friends.length + lists.incoming.length === 0 && (
            <Text style={[styles.message, { color: colors.onSurfaceVariant }]}>
              Add a friend, then try to fool them in Fake or Fact.
            </Text>
          )}
        </ScrollView>
      )}
    </GameScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  section: { gap: 8, marginTop: 8 },
  heading: { fontFamily: fonts.title, fontSize: 18 },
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
