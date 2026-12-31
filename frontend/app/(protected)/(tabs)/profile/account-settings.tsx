import { useAppTheme } from "@/src/contexts/ThemeContext";
import React, { useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
} from "react-native";
import {
  Text,
  Divider,
  TextInput,
  Button,
  ActivityIndicator,
  Snackbar,
} from "react-native-paper";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useStore } from "@/src/stores/store";
import { PROFILE_BACKGROUND_COLORS } from "@/constants/profileColors";
import { UserAvatar } from "@/src/components/UserAvatar";
import { confirmDeleteAccount } from "@/src/features/profile/confirmDeleteAccount";
import { pickPhoto } from "@/src/features/profile/pickPhoto";

const AccountSettingsScreen = () => {
  const { colors } = useAppTheme();
  const user = useStore((state) => state.user);
  const updateProfile = useStore((state) => state.updateProfile);
  const updatePreferences = useStore((state) => state.updatePreferences);
  const updatePhoto = useStore((state) => state.updatePhoto);
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [revealEmail, setRevealEmail] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const email = user?.email ?? "";
  const selectedColor =
    user?.preferences?.profileBackgroundColor ?? PROFILE_BACKGROUND_COLORS[0];

  const showToast = (message: string) => {
    setToastMessage(message);
    setToastVisible(true);
  };

  const hideToast = () => {
    setToastVisible(false);
  };

  const maskEmail = (email: string) => {
    if (!email || !email.includes("@")) return email;
    const [username, domain] = email.split("@");
    return "•".repeat(username.length) + "@" + domain;
  };

  const handleSave = async () => {
    setIsSaving(true);
    const problem = await updateProfile({
      username: username.trim(),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      bio: bio.trim(),
    });
    setIsSaving(false);
    showToast(problem ?? "Profile information saved successfully");
  };

  const changePhoto = async () => {
    const uri = await pickPhoto();
    if (!uri) return;
    setIsUploading(true);
    const problem = await updatePhoto(uri);
    setIsUploading(false);
    showToast(problem ?? "Profile photo updated successfully");
  };

  const handleColorSelect = async (color: string) => {
    const problem = await updatePreferences({ profileBackgroundColor: color });
    showToast(problem ?? "Profile background color updated");
  };

  const renderColorItem = ({ item }: { item: string }) => (
    <TouchableOpacity
      style={[
        styles.colorItem,
        { backgroundColor: item },
        selectedColor === item && styles.selectedColorItem,
      ]}
      onPress={() => handleColorSelect(item)}
    >
      {selectedColor === item && (
        <FontAwesome name="check" size={16} color="white" />
      )}
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView>
        {/* Profile Header Section */}
        <View style={styles.profileHeader}>
          {isUploading ? (
            <ActivityIndicator size={120} color={colors.primary} />
          ) : (
            <UserAvatar path={user?.profilePictureUrl} />
          )}
          <Button
            mode="outlined"
            style={styles.changePhotoButton}
            onPress={changePhoto}
            disabled={isUploading}
          >
            {isUploading ? "Uploading..." : "Change Photo"}
          </Button>
        </View>

        <Divider style={styles.divider} />

        {/* Edit Profile Section */}
        <View style={styles.inputSection}>
          <TextInput
            label="USERNAME"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            mode="outlined"
            style={styles.input}
          />
          <TextInput
            label="First Name"
            value={firstName}
            onChangeText={setFirstName}
            mode="outlined"
            style={styles.input}
          />
          <TextInput
            label="Last Name"
            value={lastName}
            onChangeText={setLastName}
            mode="outlined"
            style={styles.input}
          />
          <TextInput
            label="Bio"
            value={bio}
            onChangeText={setBio}
            maxLength={255}
            multiline={true}
            numberOfLines={5}
            mode="outlined"
            style={styles.input}
          />

          <View style={styles.sensitiveFieldWrapper}>
            <TextInput
              label="EMAIL"
              value={revealEmail ? email : maskEmail(email)}
              editable={false}
              mode="outlined"
              style={styles.input}
            />
            <TouchableOpacity onPress={() => setRevealEmail(!revealEmail)}>
              <Text style={[styles.revealText, { color: colors.primary }]}>
                {revealEmail ? "Hide" : "Reveal"}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Profile Background Color Section */}
          <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
            Profile Background
          </Text>

          <FlatList
            data={PROFILE_BACKGROUND_COLORS}
            renderItem={renderColorItem}
            keyExtractor={(item) => item}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.colorList}
          />

          <Button
            mode="contained"
            onPress={handleSave}
            loading={isSaving}
            disabled={isSaving}
            style={styles.saveButton}
          >
            Save Profile Info
          </Button>

          <View style={styles.dangerZone}>
            <Text style={[styles.dangerZoneTitle, { color: colors.error }]}>
              Danger Zone
            </Text>
            <Button
              mode="outlined"
              icon="delete"
              textColor={colors.error}
              style={[styles.deleteButton, { borderColor: colors.error }]}
              onPress={confirmDeleteAccount}
            >
              Delete Account
            </Button>
          </View>
        </View>
      </ScrollView>

      <Snackbar
        visible={toastVisible}
        onDismiss={hideToast}
        duration={3000}
        action={{
          label: "Close",
          onPress: hideToast,
        }}
      >
        {toastMessage}
      </Snackbar>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  profileHeader: {
    alignItems: "center",
    paddingVertical: 30,
  },
  changePhotoButton: {
    marginTop: 10,
  },
  divider: {
    height: 1,
    marginVertical: 10,
  },
  inputSection: {
    padding: 20,
    gap: 15,
  },
  input: {
    marginBottom: 5,
  },
  sensitiveFieldWrapper: {
    marginBottom: 8,
  },
  revealText: {
    fontSize: 14,
    fontWeight: "600",
    textAlign: "left",
    marginTop: 2,
    marginBottom: 0,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 10,
    marginBottom: 15,
  },
  colorList: {
    paddingVertical: 10,
    marginBottom: 15,
  },
  colorItem: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.1)",
  },
  selectedColorItem: {
    borderWidth: 2,
    borderColor: "white",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  saveButton: {
    marginTop: 20,
  },
  dangerZone: {
    marginTop: 40,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 0, 0, 0.2)",
  },
  dangerZoneTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 15,
  },
  deleteButton: {
    borderWidth: 1,
  },
});

export default AccountSettingsScreen;
