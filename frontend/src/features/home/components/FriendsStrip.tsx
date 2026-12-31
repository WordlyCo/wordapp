import { Pressy, Txt } from "@/src/components/ui";
import { UserAvatar } from "@/src/components/UserAvatar";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useFriends } from "@/src/hooks/useFriends";
import { radius, space } from "@/src/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";

const SIZE = 56;

export const FriendsStrip: React.FC = () => {
  const { colors } = useAppTheme();
  const router = useRouter();
  const friends = useFriends();
  const waiting = friends?.incoming.length ?? 0;
  const open = () => router.push("/(protected)/friends");

  return (
    <View style={styles.strip}>
      <Txt variant="h3">Friends</Txt>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        <Pressy
          accessibilityLabel={
            waiting ? `${waiting} friend requests` : "Add friends"
          }
          onPress={open}
        >
          <View style={styles.person}>
            <View style={[styles.add, { borderColor: colors.link }]}>
              {waiting ? (
                <Txt variant="number" color={colors.link}>
                  {waiting}
                </Txt>
              ) : (
                <MaterialCommunityIcons
                  name="plus"
                  size={26}
                  color={colors.link}
                />
              )}
            </View>
            <Txt variant="caption" color={colors.textSecondary}>
              {waiting ? "New" : "Add"}
            </Txt>
          </View>
        </Pressy>
        {friends?.friends.map((friend) => (
          <Pressy
            key={friend.id}
            accessibilityLabel={friend.username}
            onPress={open}
          >
            <View style={styles.person}>
              <UserAvatar path={friend.profilePictureUrl} size={SIZE} />
              <Txt
                variant="caption"
                color={colors.textSecondary}
                numberOfLines={1}
              >
                {friend.username}
              </Txt>
            </View>
          </Pressy>
        ))}
        {friends?.friends.length === 0 && (
          <Txt color={colors.textSecondary} style={styles.empty}>
            Bring a friend, then try to fool them.
          </Txt>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  strip: { gap: space[4] },
  row: { gap: space[4], alignItems: "flex-start" },
  person: { width: 68, alignItems: "center", gap: space[2] },
  add: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
  },
  empty: { alignSelf: "center", marginLeft: space[3] },
});
