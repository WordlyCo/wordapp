import { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { Button, Text } from "react-native-paper";
import { SplashScreen, useRouter, useSegments } from "expo-router";
import { restoreSession, useSession } from "@/lib/session";
import { demo } from "@/src/demo";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { APP_NAME } from "@/src/platform";
import { useStore } from "@/src/stores/store";

/** Decides which part of the app you see: welcome, onboarding or the app. */
export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();
  // In a browser, a page can be reloaded or opened from its address.
  const inside = useSegments()[0] === "(protected)" && Platform.OS === "web";
  const { colors } = useAppTheme();
  const status = useSession((state) => state.status);
  const user = useStore((state) => state.user);
  const hasOnboarded = useStore((state) => state.hasOnboarded);
  const isFetchingUser = useStore((state) => state.isFetchingUser);
  const authError = useStore((state) => state.authError);
  const getMe = useStore((state) => state.getMe);
  const logout = useStore((state) => state.logout);
  const reset = useStore((state) => state.reset);
  const loadOnboardingStatus = useStore((state) => state.loadOnboardingStatus);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    Promise.all([restoreSession(), loadOnboardingStatus()]).finally(() => {
      setIsReady(true);
      SplashScreen.hideAsync().catch(() => {});
    });
  }, [loadOnboardingStatus]);

  useEffect(() => {
    if (status === "signedIn") getMe();
    // Don't leave one person's words on screen for the next.
    if (status === "signedOut") reset();
  }, [status, getMe, reset]);

  const hasUser = Boolean(user);
  useEffect(() => {
    if (!isReady) return;
    if (status === "signedOut") router.replace("/(public)");
    else if (hasUser && !hasOnboarded && !demo?.isOn())
      router.replace("/(auth)/onboarding");
    else if (hasUser && !inside) router.replace("/(protected)/(tabs)/home");
  }, [isReady, status, hasUser, hasOnboarded, router]);

  const cannotLoad =
    isReady &&
    status === "signedIn" &&
    !hasUser &&
    !isFetchingUser &&
    Boolean(authError);

  return (
    <>
      {children}
      {cannotLoad && (
        <View style={[styles.cover, { backgroundColor: colors.background }]}>
          <Text variant="headlineSmall">Can&apos;t reach {APP_NAME}</Text>
          <Text variant="bodyMedium" style={styles.text}>
            Check your internet connection and try again. If that doesn&apos;t
            help, the problem is on our side.
          </Text>
          <Button mode="contained" onPress={() => getMe()}>
            Try again
          </Button>
          <Button onPress={() => logout()}>Log out</Button>
        </View>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    padding: 32,
  },
  text: { textAlign: "center" },
});
