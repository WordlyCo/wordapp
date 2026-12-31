import { PROFILE_BACKGROUND_COLORS } from "@/constants/profileColors";
import { TabScreen } from "@/src/components/TabScreen";
import { CountUp, GameButton, IconName, Txt } from "@/src/components/ui";
import { UserAvatar } from "@/src/components/UserAvatar";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { TopUsers } from "@/src/features/progress/components/TopUsers";
import { useFriends } from "@/src/hooks/useFriends";
import { useStore } from "@/src/stores/store";
import { haptics, palette, radius, space } from "@/src/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { IconButton } from "react-native-paper";

const VIEWS = ["Leaderboard", "Friends"] as const;

export default function ProfileScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const user = useStore((state) => state.user);
  const getMe = useStore((state) => state.getMe);
  const topUsers = useStore((state) => state.topFiveUsers);
  const fetchTopUsers = useStore((state) => state.fetchTopFiveUsers);
  const friends = useFriends()?.friends;
  const [view, setView] = useState<(typeof VIEWS)[number]>("Leaderboard");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    () => Promise.all([getMe(), fetchTopUsers()]),
    [getMe, fetchTopUsers]
  );
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const stats = user?.userStats;
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(" ");
  const ring =
    user?.preferences?.profileBackgroundColor ?? PROFILE_BACKGROUND_COLORS[0];
  const tiles: {
    label: string;
    value: number;
    icon: IconName;
    color: string;
  }[] = [
    {
      label: "Day streak",
      value: stats?.streak ?? 0,
      icon: "fire",
      color: palette.coral,
    },
    {
      label: "Words mastered",
      value: stats?.learningInsights.wordsMastered ?? 0,
      icon: "trophy",
      color: palette.goldDeep,
    },
    {
      label: "Diamonds",
      value: stats?.diamonds ?? 0,
      icon: "diamond-stone",
      color: palette.sky,
    },
  ];

  return (
    <TabScreen
      title="Profile"
      action={
        <IconButton
          icon="cog"
          accessibilityLabel="Settings"
          iconColor={colors.text}
          onPress={() => router.push("/(protected)/(tabs)/profile/settings")}
        />
      }
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} />
        }
      >
        <View style={styles.person}>
          <View style={[styles.ring, { borderColor: ring }]}>
            <UserAvatar
              path={user?.profilePictureUrl}
              size={104}
              color={ring}
            />
          </View>
          <Txt variant="h1" center>
            {name || user?.username}
          </Txt>
          {name !== "" && (
            <Txt color={colors.textSecondary}>@{user?.username}</Txt>
          )}
          {user?.bio && <Txt center>{user.bio}</Txt>}
        </View>

        <View style={styles.tiles}>
          {tiles.map(({ label, value, icon, color }) => (
            <View
              key={label}
              accessible
              accessibilityLabel={`${label}: ${value}`}
              style={[
                styles.tile,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <MaterialCommunityIcons name={icon} size={24} color={color} />
              <CountUp variant="number" value={value} />
              <Txt
                variant="caption"
                center
                color={colors.textSecondary}
                // Any bigger and the words break in the middle.
                maxFontSizeMultiplier={1.25}
              >
                {label}
              </Txt>
            </View>
          ))}
        </View>

        <View style={[styles.switch, { backgroundColor: colors.surfaceAlt }]}>
          {VIEWS.map((option) => {
            const on = option === view;
            return (
              <Pressable
                key={option}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => {
                  haptics.tap();
                  setView(option);
                }}
                style={[
                  styles.option,
                  on && { backgroundColor: palette.violet },
                ]}
              >
                <Txt
                  variant="h3"
                  color={on ? palette.white : colors.textSecondary}
                >
                  {option}
                </Txt>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.list}>
          {view === "Leaderboard" ? (
            <TopUsers
              users={topUsers}
              myId={user?.id}
              onBlocked={fetchTopUsers}
            />
          ) : (
            <>
              {friends?.map((friend) => (
                <View
                  key={friend.id}
                  style={[
                    styles.friend,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <UserAvatar path={friend.profilePictureUrl} size={40} />
                  <Txt variant="h3" numberOfLines={1} style={styles.name}>
                    {friend.username}
                  </Txt>
                </View>
              ))}
              {friends?.length === 0 && (
                <Txt center color={colors.textSecondary}>
                  Words are more fun with friends.
                </Txt>
              )}
              <GameButton
                title={friends?.length ? "Manage friends" : "Add a friend"}
                icon="account-plus"
                onPress={() => router.push("/(protected)/friends")}
              />
            </>
          )}
        </View>
      </ScrollView>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: space[5], gap: space[6] },
  person: { alignItems: "center", gap: space[2] },
  ring: {
    borderWidth: 5,
    borderRadius: radius.pill,
    padding: 4,
    marginBottom: space[3],
  },
  tiles: { flexDirection: "row", gap: space[4] },
  tile: {
    flex: 1,
    alignItems: "center",
    gap: space[2],
    padding: space[4],
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  switch: { flexDirection: "row", padding: 4, borderRadius: radius.pill },
  option: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
  },
  list: { gap: space[3] },
  friend: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
    minHeight: 60,
    paddingHorizontal: space[4],
    borderRadius: radius.md,
    borderWidth: 1,
  },
  name: { flex: 1 },
});
