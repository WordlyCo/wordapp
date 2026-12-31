import ErrorBoundary from "@/src/components/ErrorBoundary";
import { AuthProvider } from "@/src/contexts/AuthContext";
import { AppThemeProvider } from "@/src/contexts/ThemeContext";
import {
  Baloo2_700Bold,
  Baloo2_800ExtraBold,
} from "@expo-google-fonts/baloo-2";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import { useFonts } from "expo-font";
import { SplashScreen, Stack } from "expo-router";
import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

// AuthProvider hides it once it knows whether someone is signed in.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Baloo2_700Bold,
    Baloo2_800ExtraBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_700Bold,
  });
  // The splash screen covers this. Without the fonts, the phone's own will do.
  if (!fontsLoaded && !fontError) return null;

  return (
    <ErrorBoundary>
      <AppThemeProvider>
        <SafeAreaProvider>
          <AuthProvider>
            <Stack screenOptions={{ headerShown: false }}>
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
