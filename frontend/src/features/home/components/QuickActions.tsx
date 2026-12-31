import { useAppTheme } from "@/src/contexts/ThemeContext";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Href, useRouter } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

interface QuickAction {
  title: string;
  hint: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  route: Href;
  color: string;
  /** The darker edge the tile sits on. */
  edge: string;
  wide?: boolean;
}

// Sentence Duel is built (app/(protected)/duels) but not offered yet.
const QUICK_ACTIONS: QuickAction[] = [
  {
    title: "Fake or Fact",
    hint: "Spot the made-up meanings",
    icon: "drama-masks",
    route: "/(protected)/fakes",
    color: "#c2570c",
    edge: "#8a3b06",
    wide: true,
  },
  {
    title: "Practice",
    hint: "Today's quiz",
    icon: "brain",
    route: "/(protected)/quiz",
    color: "#5b57d1",
    edge: "#3f3c94",
  },
  {
    title: "New Words",
    hint: "Pick a word list",
    icon: "plus-circle",
    route: "/(protected)/(tabs)/store",
    color: "#0b7a5c",
    edge: "#07543f",
  },
  {
    title: "Friends",
    hint: "Fool each other",
    icon: "account-group",
    route: "/(protected)/friends",
    color: "#0a6fa8",
    edge: "#074d75",
  },
  {
    title: "Collection",
    hint: "Level up your cards",
    icon: "cards",
    route: "/(protected)/(tabs)/progress",
    color: "#c02672",
    edge: "#87184f",
  },
];

const Tile: React.FC<{ action: QuickAction }> = ({ action }) => {
  const router = useRouter();
  const pressed = useSharedValue(0);
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: pressed.value * EDGE }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.title}
      accessibilityHint={action.hint}
      onPressIn={() => {
        pressed.value = withSpring(1, { duration: 150 });
      }}
      onPressOut={() => {
        pressed.value = withSpring(0, { duration: 300 });
      }}
      onPress={() => {
        Haptics.selectionAsync();
        router.push(action.route);
      }}
      style={[
        styles.edge,
        { backgroundColor: action.edge },
        action.wide && styles.wide,
      ]}
    >
      <Animated.View
        style={[styles.tile, { backgroundColor: action.color }, pressStyle]}
      >
        <MaterialCommunityIcons
          name={action.icon}
          size={action.wide ? 130 : 96}
          color="rgba(255, 255, 255, 0.14)"
          style={styles.backdrop}
        />
        <MaterialCommunityIcons name={action.icon} size={32} color="#ffffff" />
        <View>
          <Text style={styles.title}>{action.title}</Text>
          <Text style={styles.hint}>{action.hint}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
};

interface QuickActionsProps {
  isLoading: boolean;
  pulsate?: any;
}

const QuickActions: React.FC<QuickActionsProps> = ({ isLoading, pulsate }) => {
  const { colors } = useAppTheme();
  return (
    <View style={styles.container}>
      <Text style={[styles.heading, { color: colors.onSurface }]}>Play</Text>
      <View style={styles.grid}>
        {QUICK_ACTIONS.map((action) =>
          isLoading ? (
            <Animated.View
              key={action.title}
              style={[
                styles.edge,
                styles.skeleton,
                { backgroundColor: colors.surfaceVariant },
                action.wide && styles.wide,
                pulsate,
              ]}
            />
          ) : (
            <Tile key={action.title} action={action} />
          )
        )}
      </View>
    </View>
  );
};

const EDGE = 5;

const styles = StyleSheet.create({
  container: { gap: 12, marginVertical: 8 },
  heading: { fontSize: 20, fontWeight: "800" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  edge: {
    flexBasis: "45%",
    flexGrow: 1,
    borderRadius: 22,
    paddingBottom: EDGE,
  },
  wide: { flexBasis: "100%" },
  skeleton: { height: 125 },
  tile: {
    minHeight: 120,
    borderRadius: 22,
    padding: 16,
    justifyContent: "space-between",
    overflow: "hidden",
  },
  backdrop: { position: "absolute", right: -14, bottom: -18 },
  title: { color: "#ffffff", fontSize: 18, fontWeight: "800" },
  hint: { color: "#ffffff", fontSize: 13 },
});

export default QuickActions;
