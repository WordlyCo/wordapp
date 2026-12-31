import ErrorBoundary from "@/src/components/ErrorBoundary";
import { AuthProvider } from "@/src/contexts/AuthContext";
import { AppThemeProvider } from "@/src/contexts/ThemeContext";
import { SplashScreen, Stack } from "expo-router";
import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

// AuthProvider hides it once it knows whether someone is signed in.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <AppThemeProvider>
        <SafeAreaProvider>
          <AuthProvider>
            <Stack
              screenOptions={{ headerShown: false }}
              initialRouteName="index"
            >
              <Stack.Screen name="(public)" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(protected)" />
            </Stack>
          </AuthProvider>
        </SafeAreaProvider>
      </AppThemeProvider>
    </ErrorBoundary>
  );
}
