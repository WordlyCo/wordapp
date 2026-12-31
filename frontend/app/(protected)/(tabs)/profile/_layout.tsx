import { useAppTheme } from "@/src/contexts/ThemeContext";
import { COLUMN, MENU, useWide } from "@/src/hooks/useWide";
import { fonts } from "@/src/theme";
import { Stack } from "expo-router";
import React from "react";
import { useWindowDimensions } from "react-native";

export default function ProfileLayout() {
  const { colors } = useAppTheme();
  const wide = useWide();
  const { width } = useWindowDimensions();
  // Padding, so the page color reaches the edges.
  const side = wide ? Math.max(0, (width - MENU - COLUMN) / 2) : 0;
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { color: colors.text, fontFamily: fonts.title },
        headerShadowVisible: false,
        headerTintColor: colors.link,
        contentStyle: { backgroundColor: colors.bg, paddingHorizontal: side },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: "Profile",
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      />
      <Stack.Screen name="settings" options={{ title: "Settings" }} />
      <Stack.Screen
        name="account-settings"
        options={{ title: "Edit profile" }}
      />
      <Stack.Screen name="privacy-policy" options={{ title: "Privacy" }} />
      <Stack.Screen name="preferences" options={{ title: "Preferences" }} />
    </Stack>
  );
}
