import { useAppTheme } from "@/src/contexts/ThemeContext";
import { fonts } from "@/src/theme";
import { Stack } from "expo-router";
import React from "react";

export default function ProfileLayout() {
  const { colors } = useAppTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { color: colors.text, fontFamily: fonts.title },
        headerShadowVisible: false,
        headerTintColor: colors.link,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen
        name="index"
        options={{ title: "Profile", headerShown: false }}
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
