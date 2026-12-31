import { formatTimezone, timezones } from "@/lib/utils";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useStore } from "@/src/stores/store";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import DropDownPicker from "react-native-dropdown-picker";
import { Button, Switch, Text, TextInput } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomSnackbar } from "@/src/components/CustomSnackbar";
import { UserAvatar } from "@/src/components/UserAvatar";
import { pickPhoto } from "@/src/features/profile/pickPhoto";

export default function OnboardingScreen() {
  const { colors } = useAppTheme();
  const user = useStore((state) => state.user);
  const setHasOnboarded = useStore((state) => state.setHasOnboarded);
  const updateProfile = useStore((state) => state.updateProfile);
  const updatePreferences = useStore((state) => state.updatePreferences);
  const updatePhoto = useStore((state) => state.updatePhoto);
  const isDark = user?.preferences?.theme === "dark";

  // The backend starts everyone with a made-up name such as learner-1a2b3c4d.
  const [username, setUsername] = useState(user?.username ?? "");
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [photo, setPhoto] = useState<string | null>(null);
  const [timezone, setTimezone] = useState<string>(
    Intl.DateTimeFormat().resolvedOptions().timeZone
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Dropdown-picker state
  const [open, setOpen] = useState(false);
  const [timezoneItems, setTimezoneItems] = useState(() =>
    // The phone's own time zone may not be in our short list.
    [...new Set([timezone, ...timezones])].map((tz) => ({
      label: formatTimezone(tz),
      value: tz,
    }))
  );

  const handleSubmit = async () => {
    setIsSubmitting(true);
    let failure = await updateProfile({
      username: username.trim(),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      bio: bio.trim(),
      preferences: { timeZone: timezone },
    });
    if (!failure && photo) failure = await updatePhoto(photo);
    setIsSubmitting(false);
    if (failure) setProblem(failure);
    // AuthProvider moves on to the app once this is set.
    else setHasOnboarded(true);
  };

  const handleSkip = () => {
    // Streaks are counted in this time zone, so set it even when skipping.
    updatePreferences({ timeZone: timezone });
    setHasOnboarded(true);
  };

  const handleThemeChange = async () =>
    setProblem(await updatePreferences({ theme: isDark ? "light" : "dark" }));

  const setLocalTimezone = () => {
    setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={["top"]}
    >
      <KeyboardAvoidingView
        style={styles.keyboardAvoidingView}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollViewContainer}
          showsVerticalScrollIndicator={false}
          bounces={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.headerContainer}>
            <Text variant="headlineLarge" style={styles.title}>
              Complete Your Profile
            </Text>
            <Text
              variant="bodyMedium"
              style={{ textAlign: "center", marginTop: 10 }}
            >
              Let's set up your account preferences
            </Text>
          </View>

          {/* Form */}
          <View style={styles.formContainer}>
            {/* Profile Image */}
            <View style={styles.profileImageContainer}>
              <UserAvatar path={user?.profilePictureUrl} localUri={photo} />
              <Button
                mode="contained"
                onPress={async () => setPhoto((await pickPhoto()) ?? photo)}
                style={styles.uploadButton}
              >
                Choose Photo
              </Button>
            </View>

            {/* Name & Bio */}
            <TextInput
              mode="outlined"
              label="Username"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />
            <TextInput
              mode="outlined"
              label="First Name"
              value={firstName}
              onChangeText={setFirstName}
              style={styles.input}
            />
            <TextInput
              mode="outlined"
              label="Last Name"
              value={lastName}
              onChangeText={setLastName}
              style={styles.input}
            />
            <TextInput
              mode="outlined"
              label="Bio"
              value={bio}
              onChangeText={setBio}
              maxLength={255}
              multiline
              numberOfLines={3}
              style={styles.input}
            />

            <View style={styles.pickerContainer}>
              <DropDownPicker
                open={open}
                value={timezone}
                items={timezoneItems}
                setOpen={setOpen}
                setValue={setTimezone}
                setItems={setTimezoneItems}
                placeholder="Select timezone..."
                searchable={true}
                searchPlaceholder="Search..."
                listMode="SCROLLVIEW"
                style={{
                  backgroundColor: colors.background,
                  borderColor: open ? colors.primary : colors.outline,
                  height: 56,
                }}
                textStyle={{ color: colors.onSurface, fontSize: 16 }}
                placeholderStyle={{ color: colors.onSurface }}
                dropDownContainerStyle={{
                  backgroundColor: colors.surface,
                  borderColor: colors.primary,
                  maxHeight: 250,
                }}
                labelStyle={{ fontSize: 16 }}
                listItemContainerStyle={{ paddingVertical: 8 }}
                searchContainerStyle={{
                  borderBottomColor: colors.primary,
                }}
                searchTextInputStyle={{
                  color: colors.onSurface,
                  borderWidth: 0,
                }}
                ArrowDownIconComponent={() => (
                  <MaterialCommunityIcons
                    name="chevron-down"
                    size={24}
                    color={colors.primary}
                  />
                )}
                ArrowUpIconComponent={() => (
                  <MaterialCommunityIcons
                    name="chevron-up"
                    size={24}
                    color={colors.primary}
                  />
                )}
                zIndex={9999}
                zIndexInverse={9999}
              />
            </View>

            <Button
              mode="contained"
              onPress={setLocalTimezone}
              style={{ marginTop: 16 }}
            >
              Set to Local Timezone
            </Button>
          </View>

          {/* Theme Switch */}
          <View style={styles.themeContainer}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <MaterialCommunityIcons
                name={isDark ? "weather-night" : "weather-sunny"}
                size={24}
                color={colors.primary}
                style={{ marginRight: 8 }}
              />
              <Text variant="bodyMedium">Theme</Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={handleThemeChange}
              color={colors.primary}
            />
          </View>

          {/* Submit / Skip */}
          <Button
            mode="contained"
            onPress={handleSubmit}
            style={styles.submitButton}
            contentStyle={styles.buttonContent}
            loading={isSubmitting}
            disabled={isSubmitting}
          >
            Save Profile
          </Button>
          <Button
            mode="text"
            onPress={handleSkip}
            style={{ marginTop: 10, marginBottom: 20 }}
          >
            Skip for Now
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
      <CustomSnackbar
        visible={Boolean(problem)}
        message={problem ?? ""}
        type="error"
        onDismiss={() => setProblem(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  keyboardAvoidingView: { flex: 1 },
  scrollViewContainer: {
    flexGrow: 1,
    gap: 15,
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  headerContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  title: {
    textAlign: "center",
    fontWeight: "200",
  },
  formContainer: {
    gap: 16,
  },
  profileImageContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  uploadButton: {
    marginTop: 10,
  },
  input: {
    width: "100%",
  },
  pickerContainer: {
    width: "100%",
    marginTop: 8,
    zIndex: 9999,
  },
  themeContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    marginTop: 16,
  },
  submitButton: {
    marginTop: 24,
  },
  buttonContent: {
    height: 48,
  },
});
