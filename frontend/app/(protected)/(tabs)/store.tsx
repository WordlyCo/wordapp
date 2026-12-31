import { debounce } from "@/lib/utils";
import { Mascot } from "@/src/components/Mascot";
import { GameButton, SearchBox, Txt } from "@/src/components/ui";
import { WordListCard } from "@/src/components/WordListCard";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useStore } from "@/src/stores/store";
import { palette, space } from "@/src/theme";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  View,
  type FlatListInstance,
} from "react-native";
import { IconButton } from "react-native-paper";

const PER_PAGE = 20;

export default function WordListsScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const lists = useStore((state) => state.wordLists);
  const { page, totalPages } = useStore((state) => state.wordListPageInfo);
  const loading = useStore((state) => state.isFetchingWordLists);
  const fetchLists = useStore((state) => state.fetchWordLists);
  const add = useStore((state) => state.addListToUserLists);
  const remove = useStore((state) => state.removeListFromUserLists);
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const searchSoon = useMemo(() => debounce(setSearch, 350), []);
  const listRef = useRef<FlatListInstance>(null);

  useEffect(() => {
    fetchLists(1, PER_PAGE, search);
  }, [fetchLists, search]);

  const goTo = async (next: number) => {
    await fetchLists(next, PER_PAGE, search);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const type = (value: string) => {
    setText(value);
    searchSoon(value.trim());
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={styles.search}>
        <SearchBox
          placeholder="Search word lists"
          value={text}
          onChangeText={type}
        />
      </View>
      <FlatList
        ref={listRef}
        data={lists}
        keyExtractor={(list) => String(list.id)}
        renderItem={({ item }) => (
          <WordListCard
            list={item}
            onPress={() => router.push(`/(protected)/list/${item.id}`)}
            action={{
              icon: item.inUsersBank ? "check" : "plus",
              label: item.inUsersBank
                ? `Remove ${item.name} from my lists`
                : `Add ${item.name} to my lists`,
              on: item.inUsersBank,
              color: palette.mint,
              onPress: () =>
                item.inUsersBank ? remove(item.id) : add(item.id),
            }}
          />
        )}
        contentContainerStyle={styles.list}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <View style={styles.empty}>
              <Mascot mood="idle" size={96} />
              <Txt variant="h2" center>
                No lists found
              </Txt>
              {search ? (
                <GameButton title="Clear search" onPress={() => type("")} />
              ) : (
                <GameButton title="Try again" onPress={() => goTo(1)} />
              )}
            </View>
          )
        }
        ListFooterComponent={
          totalPages > 1 ? (
            <View style={styles.pages}>
              <IconButton
                icon="chevron-left"
                accessibilityLabel="Page before"
                disabled={loading || page <= 1}
                onPress={() => goTo(page - 1)}
              />
              <Txt color={colors.textSecondary}>
                {page} of {totalPages}
              </Txt>
              <IconButton
                icon="chevron-right"
                accessibilityLabel="Next page"
                disabled={loading || page >= totalPages}
                onPress={() => goTo(page + 1)}
              />
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  search: { paddingHorizontal: space[5], paddingVertical: space[3] },
  list: { padding: space[5], paddingTop: space[3], gap: space[4] },
  empty: { alignItems: "center", gap: space[4], paddingTop: space[7] },
  pages: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space[4],
  },
});
