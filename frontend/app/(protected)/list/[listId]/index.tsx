import { GameScreen, Loading } from "@/src/components/GameScreen";
import { GameButton, SearchBox, Txt } from "@/src/components/ui";
import { listFacts } from "@/src/components/WordListCard";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useStore } from "@/src/stores/store";
import { radius, space } from "@/src/theme";
import { Word } from "@/src/types/words";
import { useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import React, { useEffect, useState } from "react";
import { FlatList, Image, StyleSheet, View } from "react-native";
import { IconButton } from "react-native-paper";

export default function ListScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  const { colors } = useAppTheme();
  const selected = useStore((state) => state.selectedList);
  const loading = useStore((state) => state.isFetchingList);
  const fetchList = useStore((state) => state.fetchList);
  const add = useStore((state) => state.addListToUserLists);
  const remove = useStore((state) => state.removeListFromUserLists);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    fetchList(listId);
    setAsked(true);
  }, [fetchList, listId]);

  // The store can still hold the list opened before this one.
  const list = String(selected?.id) === listId ? selected : null;
  if (!list) {
    return (
      <GameScreen title="Word list" back>
        <Loading
          error={asked && !loading ? "Couldn't open this list." : null}
          onRetry={() => fetchList(listId)}
        />
      </GameScreen>
    );
  }

  const toggle = async () => {
    setSaving(true);
    await (list.inUsersBank ? remove(listId) : add(listId));
    setSaving(false);
  };

  const wanted = search.trim().toLowerCase();
  return (
    <GameScreen title="Word list" back>
      <FlatList
        data={list.words.filter(({ word }) =>
          word.toLowerCase().includes(wanted)
        )}
        keyExtractor={(word) => String(word.id)}
        renderItem={({ item }) => <WordRow word={item} />}
        contentContainerStyle={styles.list}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.header}>
            <Txt variant="h1">{list.name}</Txt>
            <Txt color={colors.textSecondary}>{list.description}</Txt>
            <Txt variant="caption" color={colors.textSecondary}>
              {listFacts(list, list.words.length)}
            </Txt>
            {!!list.imageUrl && (
              <Image source={{ uri: list.imageUrl }} style={styles.image} />
            )}
            <GameButton
              title={
                list.inUsersBank ? "Remove from my lists" : "Add to my lists"
              }
              icon={list.inUsersBank ? "minus" : "plus"}
              tone={list.inUsersBank ? "quiet" : "violet"}
              loading={saving}
              onPress={toggle}
            />
            <SearchBox
              placeholder="Search this list"
              value={search}
              onChangeText={setSearch}
            />
          </View>
        }
        ListEmptyComponent={
          <Txt center color={colors.textSecondary}>
            No words found.
          </Txt>
        }
      />
    </GameScreen>
  );
}

const WordRow: React.FC<{ word: Word }> = ({ word }) => {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.top}>
        <View style={styles.word}>
          <Txt variant="h2">{word.word}</Txt>
          <Txt variant="caption" color={colors.textSecondary}>
            {word.partOfSpeech}
          </Txt>
        </View>
        <IconButton
          icon="volume-high"
          mode="contained-tonal"
          accessibilityLabel={`Hear ${word.word}`}
          onPress={() => Speech.speak(word.word, { language: "en", rate: 0.8 })}
        />
      </View>
      <Txt>{word.definition}</Txt>
      {word.examples?.map((example) => (
        <Txt key={example} color={colors.textSecondary}>
          “{example}”
        </Txt>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  list: { padding: space[5], gap: space[4] },
  header: { gap: space[4] },
  image: { height: 180, borderRadius: radius.lg },
  card: {
    gap: space[3],
    padding: space[5],
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  top: { flexDirection: "row", alignItems: "center" },
  word: { flex: 1 },
});
