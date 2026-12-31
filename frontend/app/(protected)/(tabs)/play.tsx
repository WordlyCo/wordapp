import { TabScreen } from "@/src/components/TabScreen";
import { IconName, Txt } from "@/src/components/ui";
import { HeistCard } from "@/src/features/heist/components/HeistCard";
import { HomeCard } from "@/src/features/home/components/HomeCard";
import { useWide } from "@/src/hooks/useWide";
import { motion, palette, space } from "@/src/theme";
import { Href, useRouter } from "expo-router";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

type Place = {
  title: string;
  hint: string;
  icon: IconName;
  color: string;
  route: Href;
};

// Sentence Duel is built (app/(protected)/duels) but not offered yet.
const GAMES: Place[] = [
  {
    title: "Fake or Fact",
    hint: "Ten meanings. Which are made up?",
    icon: "drama-masks",
    color: palette.coral,
    route: "/(protected)/fakes",
  },
  {
    title: "Write a fake",
    hint: "Invent a meaning and fool your friends",
    icon: "pencil",
    color: palette.goldDeep,
    route: "/(protected)/fakes/write",
  },
  {
    title: "Daily practice",
    hint: "A quick quiz at your level",
    icon: "brain",
    color: palette.sky,
    route: "/(protected)/quiz",
  },
];

const WORDS: Place[] = [
  {
    title: "Word lists",
    hint: "Pick a topic to learn next",
    icon: "book-open-variant",
    color: palette.violet,
    route: "/(protected)/(tabs)/store",
  },
  {
    title: "My lists",
    hint: "The words you're learning",
    icon: "bookmark-multiple",
    color: palette.mint,
    route: "/(protected)/(tabs)/bank",
  },
];

export default function PlayScreen() {
  const router = useRouter();
  const wide = useWide();
  const cards = (places: Place[], offset: number) => (
    <View style={[styles.cards, wide && styles.grid]}>
      {places.map(({ route, ...place }, index) => (
        <Animated.View
          key={place.title}
          style={wide && styles.cell}
          entering={FadeInDown.delay((offset + index) * motion.stagger)}
        >
          {/* Three across leaves no room beside the icon. */}
          <HomeCard
            wide={!wide}
            {...place}
            onPress={() => router.push(route)}
          />
        </Animated.View>
      ))}
    </View>
  );

  return (
    <TabScreen title="Play">
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <HeistCard />
        {cards(GAMES, 1)}
        <Txt variant="h2" accessibilityRole="header" style={styles.heading}>
          Your words
        </Txt>
        {cards(WORDS, 4)}
      </ScrollView>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: space[5], paddingTop: space[3], gap: space[4] },
  cards: { gap: space[4] },
  grid: { flexDirection: "row" },
  cell: { flex: 1 },
  heading: { marginTop: space[4] },
});
