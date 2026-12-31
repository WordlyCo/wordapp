import { callApi } from "@/lib/api";
import { CardLevel, cardLevel, cardPoints } from "@/src/features/progress/level";
import { useStore } from "@/src/stores/store";
import { Word } from "@/src/types/words";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

const PER_PAGE = 20;
const ORDER: CardLevel[] = ["New", "Bronze", "Silver", "Gold"];

type Page = {
  items: Word[];
  pageInfo: { page: number; totalPages: number; totalItems: number };
};

/** Remembers each card's tier, and says which are better than last time. */
const findLevelUps = async (userId: string, words: Word[]) => {
  const key = `card-tiers-${userId}`;
  try {
    const seen = JSON.parse((await AsyncStorage.getItem(key)) ?? "{}");
    const better = words.filter(
      (word) => ORDER.indexOf(cardLevel(cardPoints(word))) > seen[word.id]
    );
    for (const word of words)
      seen[word.id] = ORDER.indexOf(cardLevel(cardPoints(word)));
    await AsyncStorage.setItem(key, JSON.stringify(seen));
    return better.map((word) => word.id);
  } catch {
    // Only the little spin is lost.
    return [];
  }
};

/** The player's cards, a page at a time, newest first. */
export const useCards = (tier: CardLevel | null, search: string) => {
  const userId = useStore((state) => state.user?.id);
  const [cards, setCards] = useState<Word[] | null>(null);
  const [total, setTotal] = useState(0);
  const [leveledUp, setLeveledUp] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const page = useRef({ number: 0, last: 1 });
  // Only the newest request may change what's on screen.
  const request = useRef(0);

  const load = useCallback(
    async (number: number) => {
      const mine = ++request.current;
      const query = [
        `page=${number}`,
        `per_page=${PER_PAGE}`,
        tier && `tier=${tier.toLowerCase()}`,
        search && `search=${encodeURIComponent(search)}`,
      ].filter(Boolean);
      const { data, error } = await callApi<Page>(
        `/users/progress/words?${query.join("&")}`
      );
      if (mine !== request.current) return;
      setError(error);
      if (!data) return;
      const better = userId ? await findLevelUps(userId, data.items) : [];
      if (mine !== request.current) return;
      page.current = { number, last: data.pageInfo.totalPages };
      setTotal(data.pageInfo.totalItems);
      setLeveledUp((before) => (number === 1 ? better : [...before, ...better]));
      setCards((before) => {
        if (number === 1 || !before) return data.items;
        const known = new Set(before.map((word) => word.id));
        return [...before, ...data.items.filter((word) => !known.has(word.id))];
      });
    },
    [tier, search, userId]
  );

  const reload = useCallback(() => load(1), [load]);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const loadMore = () => {
    const { number, last } = page.current;
    if (number > 0 && number < last) load(number + 1);
  };

  return { cards, total, leveledUp, error, reload, loadMore };
};
