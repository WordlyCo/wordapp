import { PlayerMenu } from "@/src/components/PlayerMenu";
import { Txt } from "@/src/components/ui";
import { UserAvatar } from "@/src/components/UserAvatar";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { palette, radius, space } from "@/src/theme";
import { TopFiveUser } from "@/src/types/user";
import React from "react";
import { StyleSheet, View } from "react-native";

const MEDALS = [palette.gold, palette.silver, palette.bronze];

interface TopUsersProps {
  users: TopFiveUser[];
  /** The player's own row stands out. */
  myId?: string;
  onBlocked?: () => void;
}

/** The leaderboard: the five players who have learned the most. */
export const TopUsers: React.FC<TopUsersProps> = ({ users, myId, onBlocked }) => {
  const { colors } = useAppTheme();
  return users.map((user, index) => (
    <View
      key={user.id}
      style={[
        styles.row,
        {
          backgroundColor:
            user.id === myId ? colors.primaryContainer : colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <View
        style={[
          styles.rank,
          { backgroundColor: MEDALS[index] ?? colors.surfaceAlt },
        ]}
      >
        <Txt variant="h3" color={MEDALS[index] ? palette.ink : colors.text}>
          {index + 1}
        </Txt>
      </View>
      <UserAvatar path={user.profilePictureUrl} size={40} />
      <Txt variant="h3" numberOfLines={1} style={styles.name}>
        {user.username}
      </Txt>
      <Txt color={colors.textSecondary}>
        {user.totalWordsLearned}{" "}
        {user.totalWordsLearned === 1 ? "word" : "words"}
      </Txt>
      {user.id !== myId && (
        <PlayerMenu
          player={{ id: Number(user.id), username: user.username }}
          onBlocked={onBlocked}
        />
      )}
    </View>
  ));
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
    minHeight: 60,
    paddingHorizontal: space[4],
    borderRadius: radius.md,
    borderWidth: 1,
  },
  rank: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { flex: 1 },
});
