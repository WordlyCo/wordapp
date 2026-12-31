import { Stack } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { DemoBar } from "@/src/demo/DemoBar";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { View } from "react-native";
import { useStore } from "@/src/stores/store";
import { useEffect } from "react";

// These cover the tabs and close with an X.
const GAMES = ["heist", "fakes/index", "fakes/write", "level-check", "quiz"];

export default function ProtectedLayout() {
  const { colors, dark } = useAppTheme();

  const user = useStore((state) => state.user);
  const isFetchingUser = useStore((state) => state.isFetchingUser);
  const fetchMe = useStore((state) => state.getMe);

  useEffect(() => {
    if (!user && !isFetchingUser) {
      fetchMe();
    }
  }, [user]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <SafeAreaView
        edges={["left", "right"]}
        style={{ backgroundColor: colors.surface }}
      />
      <DemoBar />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          statusBarStyle: dark ? "light" : "dark",
        }}
      >
        {GAMES.map((name) => (
          <Stack.Screen
            key={name}
            name={name}
            options={{
              presentation: "fullScreenModal",
              // The heist is dark in light mode too.
              ...(name === "heist" && { statusBarStyle: "light" }),
            }}
          />
        ))}
      </Stack>
    </View>
  );
}
