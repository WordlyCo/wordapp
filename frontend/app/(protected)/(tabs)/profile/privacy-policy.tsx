import { useAppTheme } from "@/src/contexts/ThemeContext";
import { APP_NAME } from "@/src/platform";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import React from "react";
import { View, StyleSheet, ScrollView, TouchableOpacity } from "react-native";
import { Text } from "react-native-paper";
import { confirmDeleteAccount } from "@/src/features/profile/confirmDeleteAccount";

const PrivacyPolicyScreen = () => {
  const { colors } = useAppTheme();
  const renderSettingItem = (
    icon: keyof typeof MaterialCommunityIcons.glyphMap,
    title: string,
    onPress: () => void,
    iconColor = colors.primary
  ) => (
    <TouchableOpacity style={styles.settingItem} onPress={onPress}>
      <View style={styles.settingIconContainer}>
        <MaterialCommunityIcons name={icon} size={24} color={iconColor} />
      </View>
      <Text style={[styles.settingText, { color: colors.onSurface }]}>
        {title}
      </Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={styles.content}>
        <Text style={styles.section}>Last updated: December 2026</Text>
        <Text style={styles.paragraph}>
          {APP_NAME} collects only what’s needed to run and improve your learning
          experience—your email for account sign‑in and your quiz activity (word
          lists, streaks & diamonds). We never sell your personal data. You can delete your account at any time from settings and all your
          data will be permanently removed.
        </Text>
        <Text style={styles.paragraph}>
          Your username, photo and learning totals appear on the leaderboard.
          Friends also see the fake definitions and duel sentences you write.
          Sentences from Sentence Duel are sent to OpenAI to be scored, without
          your name, username or email. Please don’t put personal details in
          them.
        </Text>
        <Text style={styles.paragraph}>
          Questions? Reach us at privacy@wordapp.app.
        </Text>
      </View>
      <View
        style={[
          styles.sectionContainer,
          { backgroundColor: colors.surfaceVariant },
        ]}
      >
        {renderSettingItem(
          "delete",
          "Delete Account",
          confirmDeleteAccount,
          colors.error
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 20,
  },
  section: {
    fontSize: 16,
    fontWeight: "bold",
    marginTop: 15,
    marginBottom: 10,
  },
  paragraph: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 15,
  },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    paddingHorizontal: 16,
  },
  settingIconContainer: {
    width: 40,
    alignItems: "center",
    marginRight: 10,
  },
  settingText: {
    fontSize: 16,
  },
  sectionContainer: {
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 16,
  },
});

export default PrivacyPolicyScreen;
