import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useRouter } from "expo-router";
import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { ActivityIndicator, Button, IconButton, Text } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

interface GameScreenProps {
  title: string;
  children: React.ReactNode;
}

/** A full screen with a back button that stays clear of the keyboard. */
export const GameScreen: React.FC<GameScreenProps> = ({ title, children }) => {
  const { colors } = useAppTheme();
  const router = useRouter();
  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={styles.header}>
        <IconButton
          icon="arrow-left"
          accessibilityLabel="Back"
          onPress={() => router.back()}
        />
        <Text style={[styles.title, { color: colors.onBackground }]}>
          {title}
        </Text>
        <View style={styles.headerSpace} />
      </View>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

interface LoadingProps {
  /** What went wrong, if loading failed. */
  error: string | null;
  onRetry: () => void;
}

export const Loading: React.FC<LoadingProps> = ({ error, onRetry }) => {
  const { colors } = useAppTheme();
  return (
    <View style={styles.loading}>
      {error ? (
        <>
          <Text style={[styles.error, { color: colors.onBackground }]}>
            {error}
          </Text>
          <Button mode="contained" onPress={onRetry}>
            Try again
          </Button>
        </>
      ) : (
        <ActivityIndicator color={colors.primary} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center" },
  headerSpace: { width: 52 },
  title: { flex: 1, textAlign: "center", fontSize: 20, fontWeight: "800" },
  loading: { alignItems: "center", gap: 16, padding: 24 },
  error: { textAlign: "center" },
});
