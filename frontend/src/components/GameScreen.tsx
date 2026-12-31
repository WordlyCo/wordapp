import { GameButton, Txt } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { COLUMN, useWide } from "@/src/hooks/useWide";
import { gradients, palette, space } from "@/src/theme";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { IconButton } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

interface GameScreenProps {
  title: string;
  children: React.ReactNode;
  /** An arrow instead of an X, for screens that slide in from the side. */
  back?: boolean;
  /** The dark Word Heist background, in light mode too. */
  vault?: boolean;
  /** In the top right corner. */
  corner?: React.ReactNode;
}

/** A full screen with a way out, that stays clear of the keyboard. */
export const GameScreen: React.FC<GameScreenProps> = ({
  title,
  children,
  back,
  vault,
  corner,
}) => {
  const { colors } = useAppTheme();
  const router = useRouter();
  const wide = useWide();
  const ink = vault ? palette.white : colors.text;
  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      {vault && (
        <LinearGradient
          colors={gradients.heist}
          style={StyleSheet.absoluteFill}
        />
      )}
      <SafeAreaView
        edges={["top", "bottom"]}
        style={[styles.screen, wide && styles.wide]}
      >
        <View style={styles.header}>
          <View style={styles.side}>
            <IconButton
              icon={back ? "arrow-left" : "close"}
              accessibilityLabel={back ? "Back" : "Close"}
              iconColor={ink}
              onPress={() =>
                // A page opened from its web address has nothing behind it.
                router.canGoBack() ? router.back() : router.replace("/")
              }
            />
          </View>
          <Txt
            variant="h2"
            center
            color={ink}
            accessibilityRole="header"
            style={styles.title}
          >
            {title}
          </Txt>
          <View style={[styles.side, styles.right]}>{corner}</View>
        </View>
        <KeyboardAvoidingView
          style={styles.screen}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {children}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
};

interface LoadingProps {
  /** What went wrong, if loading failed. */
  error: string | null;
  onRetry: () => void;
  color?: string;
}

export const Loading: React.FC<LoadingProps> = ({ error, onRetry, color }) => {
  const { colors } = useAppTheme();
  return (
    <View style={styles.loading}>
      {error ? (
        <>
          <Txt center color={color}>
            {error}
          </Txt>
          <GameButton title="Try again" onPress={onRetry} />
        </>
      ) : (
        <ActivityIndicator color={color ?? colors.primary} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  wide: {
    width: "100%",
    maxWidth: COLUMN,
    alignSelf: "center",
    paddingVertical: space[6],
  },
  header: { flexDirection: "row", alignItems: "center", minHeight: 52 },
  side: { width: 92 },
  right: { alignItems: "flex-end", paddingRight: space[5] },
  title: { flex: 1 },
  loading: { gap: space[5], padding: space[6] },
});
