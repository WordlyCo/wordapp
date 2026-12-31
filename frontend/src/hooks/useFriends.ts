import { callApi } from "@/lib/api";
import { Friends } from "@/src/types/games";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

/** The player's friends, fresh each time the screen is opened. */
export const useFriends = () => {
  const [friends, setFriends] = useState<Friends | null>(null);
  useFocusEffect(
    useCallback(() => {
      let here = true;
      callApi<Friends>("/friends/").then(({ data }) => {
        if (here && data) setFriends(data);
      });
      return () => {
        here = false;
      };
    }, [])
  );
  return friends;
};
