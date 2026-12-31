import { debounce } from "@/lib/utils";
import { Mascot } from "@/src/components/Mascot";
import { Chips, GameButton, SearchBox, Txt } from "@/src/components/ui";
import { WordListCard } from "@/src/components/WordListCard";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { PAGE, useWide } from "@/src/hooks/useWide";
import { useStore } from "@/src/stores/store";
import { palette, space } from "@/src/theme";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";

const FILTERS = ["All", "Favorites", "Completed"] as const;

export default function MyListsScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const wide = useWide();
  const lists = useStore((state) => state.userLists);
  const loading = useStore((state) => state.isFetchingUserLists);
  const fetchLists = useStore((state) => state.fetchUserLists);
  const setFavorite = useStore((state) => state.updateListFavoriteStatus);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const searchSoon = useMemo(() => debounce(setSearch, 350), []);
  const filtered = filter !== "All" || !!search;

  useEffect(() => {
    fetchLists({
      searchQuery: search,
      filterBy: filter === "All" ? null : filter.toLowerCase(),
    });
  }, [fetchLists, filter, search]);

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: colors.bg },
        wide && styles.wide,
      ]}
    >
      {wide && (
        <Txt variant="h1" accessibilityRole="header" style={styles.title}>
          My lists
        </Txt>
      )}
      <View style={styles.search}>
        <SearchBox
          placeholder="Search my lists"
          value={text}
          onChangeText={(value) => {
            setText(value);
            searchSoon(value.trim());
          }}
        />
      </View>
      <Chips options={FILTERS} selected={filter} onSelect={setFilter} />
      <FlatList
        data={lists}
        // A list can only change its columns by starting again.
        key={wide ? "wide" : "narrow"}
        numColumns={wide ? 2 : 1}
        columnWrapperStyle={wide && styles.columns}
        keyExtractor={(list) => String(list.id)}
        renderItem={({ item }) => (
          <WordListCard
            style={wide && styles.half}
            list={item}
            onPress={() => router.push(`/(protected)/list/${item.id}`)}
            action={{
              icon: item.isFavorite ? "heart" : "heart-outline",
              label: item.isFavorite
                ? `Remove ${item.name} from favorites`
                : `Add ${item.name} to favorites`,
              on: item.isFavorite,
              color: palette.coral,
              onPress: () => setFavorite(item.id, !item.isFavorite),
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
                {filtered ? "No lists here yet" : "Pick your first list"}
              </Txt>
              <Txt center color={colors.textSecondary}>
                {filtered
                  ? "Try another filter or search."
                  : "Its words will show up in your practice."}
              </Txt>
              {!filtered && (
                <GameButton
                  title="Find a word list"
                  onPress={() => router.push("/(protected)/(tabs)/store")}
                />
              )}
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  wide: {
    width: "100%",
    maxWidth: PAGE,
    alignSelf: "center",
    paddingTop: space[6],
  },
  title: { paddingHorizontal: space[5] },
  columns: { gap: space[4] },
  // Not flex, so the last card stays the same size when it's alone.
  half: { width: "49%" },
  search: { paddingHorizontal: space[5], paddingVertical: space[3] },
  list: { padding: space[5], paddingTop: space[3], gap: space[4] },
  empty: { alignItems: "center", gap: space[4], paddingTop: space[7] },
});
