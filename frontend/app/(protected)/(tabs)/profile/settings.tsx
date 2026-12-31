import React, { useState } from "react";
import { View, StyleSheet, ScrollView, Linking } from "react-native";
import { useRouter } from "expo-router";

import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useStore } from "@/src/stores/store";
import { APP_NAME } from "@/src/platform";
import {
  SettingSection,
  SettingButton,
  SettingSwitch,
} from "@/src/features/profile/components";
import { CustomSnackbar } from "@/src/components/CustomSnackbar";

/** The address in our privacy policy. */
const CONTACT_EMAIL = "khachoyannver@gmail.com";

const SettingsScreen = () => {
  const router = useRouter();
  const { colors } = useAppTheme();
  const logout = useStore((state) => state.logout);
  const preferences = useStore((state) => state.user?.preferences);
  const updatePreferences = useStore((state) => state.updatePreferences);
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState("");

  const showProblem = (problem: string | null) => {
    if (!problem) return;
    setSnackbarMessage(problem);
    setSnackbarVisible(true);
  };

  const handleThemeChange = async () =>
    showProblem(
      await updatePreferences({
        theme: preferences?.theme === "dark" ? "light" : "dark",
      })
    );

  const contactUs = () =>
    Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(APP_NAME)}`).catch(() =>
      showProblem(`Email us at ${CONTACT_EMAIL}`)
    );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView style={styles.scrollView}>
        <SettingSection title="Account" colors={colors}>
          <SettingButton
            icon="account"
            title="Edit profile"
            titleColor={colors.onSurface}
            onPress={() =>
              router.push("/(protected)/(tabs)/profile/account-settings")
            }
            iconColor={colors.primary}
          />
          <SettingButton
            icon="cog"
            title="Preferences"
            titleColor={colors.onSurface}
            iconColor={colors.primary}
            onPress={() =>
              router.push("/(protected)/(tabs)/profile/preferences")
            }
          />
          <SettingButton
            icon="lock"
            title="Privacy"
            titleColor={colors.onSurface}
            iconColor={colors.primary}
            onPress={() =>
              router.push("/(protected)/(tabs)/profile/privacy-policy")
            }
          />
          <SettingButton
            icon="block-helper"
            title="Blocked players"
            titleColor={colors.onSurface}
            iconColor={colors.primary}
            onPress={() => router.push("/(protected)/blocked")}
          />
        </SettingSection>

        <SettingSection title="Support & About" colors={colors}>
          <SettingButton
            icon="email-outline"
            title="Contact us"
            titleColor={colors.onSurface}
            onPress={contactUs}
            iconColor={colors.primary}
          />
        </SettingSection>

        <SettingSection title="Appearance" colors={colors}>
          <SettingSwitch
            icon={
              preferences?.theme === "dark"
                ? "moon-waning-crescent"
                : "white-balance-sunny"
            }
            iconColor={colors.primary}
            title={preferences?.theme === "dark" ? "Dark" : "Light"}
            titleColor={colors.onSurface}
            value={preferences?.theme === "dark"}
            onValueChange={handleThemeChange}
          />
        </SettingSection>

        <SettingSection title="Actions" colors={colors}>
          <SettingButton
            icon="logout"
            title="Log out"
            titleColor={colors.onSurface}
            onPress={logout}
            iconColor={colors.error}
          />
        </SettingSection>
        <View style={styles.bottomSpace} />
      </ScrollView>
      <CustomSnackbar
        visible={snackbarVisible}
        message={snackbarMessage}
        type="info"
        onDismiss={() => setSnackbarVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 10,
  },
  scrollView: {
    flex: 1,
  },
  bottomSpace: {
    height: 80,
  },
  topSpace: {
    height: 10,
  },
});

export default SettingsScreen;
