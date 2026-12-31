import { debounce } from "@/lib/utils";
import { Loading } from "@/src/components/GameScreen";
import { Mascot } from "@/src/components/Mascot";
import { TabScreen } from "@/src/components/TabScreen";
import { Chips, GameButton, SearchBox, Txt } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { WordCard } from "@/src/features/progress/components/WordCard";
import { useCards } from "@/src/features/progress/useCards";
import { useWide } from "@/src/hooks/useWide";
import { space } from "@/src/theme";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";

const FILTERS = ["All", "Gold", "Silver", "Bronze", "New"] as const;

export default function CollectionScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const wide = useWide();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const tier = filter === "All" ? null : filter;
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const searchSoon = useMemo(() => debounce(setSearch, 350), []);
  const { cards, total, leveledUp, error, reload, loadMore } = useCards(
    tier,
    search
  );
  const filtered = Boolean(tier || search);

  let empty = <Loading error={error} onRetry={reload} />;
  if (cards && !error) {
    empty = (
      <View style={styles.empty}>
        <Mascot mood="idle" size={96} />
        <Txt variant="h2" center>
          {filtered ? "No cards here yet" : "Your first card is waiting"}
        </Txt>
        <Txt center color={colors.textSecondary}>
          {filtered
            ? "Try another tier or search."
            : "Every word you play becomes a card."}
        </Txt>
        {!filtered && (
          <GameButton
            title="Start practicing"
            onPress={() => router.push("/(protected)/quiz")}
          />
        )}
      </View>
    );
  }

  return (
    <TabScreen
      title="Collection"
      action={
        cards && (
          <Txt color={colors.textSecondary}>
            {total} {total === 1 ? "card" : "cards"}
          </Txt>
        )
      }
    >
      <View style={styles.search}>
        <SearchBox
          placeholder="Search your cards"
          value={text}
          onChangeText={(value) => {
            setText(value);
            searchSoon(value.trim());
          }}
        />
      </View>
      <Chips options={FILTERS} selected={filter} onSelect={setFilter} />
      <FlatList
        data={cards ?? []}
        // A list can only change its columns by starting again.
        key={wide ? "wide" : "narrow"}
        numColumns={wide ? 4 : 2}
        keyExtractor={(word) => String(word.id)}
        renderItem={({ item }) => (
          <WordCard item={item} leveledUp={leveledUp.includes(item.id)} />
        )}
        extraData={leveledUp}
        columnWrapperStyle={wide ? styles.wideRow : styles.row}
        contentContainerStyle={styles.list}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onEndReached={loadMore}
        onEndReachedThreshold={0.6}
        ListEmptyComponent={empty}
      />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  search: { paddingHorizontal: space[5], paddingVertical: space[3] },
  list: { padding: space[5], paddingTop: space[3], gap: space[4] },
  row: { justifyContent: "space-between" },
  wideRow: { gap: "1.6%" },
  empty: { alignItems: "center", gap: space[4], paddingTop: space[7] },
});
