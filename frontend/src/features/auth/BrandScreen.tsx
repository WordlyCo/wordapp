import { Txt } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useWide } from "@/src/hooks/useWide";
import { gradients, palette, radius, space } from "@/src/theme";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import Animated, {
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface BrandScreenProps {
  title: string;
  subtitle?: string;
  /** The welcome screen has a bigger tile and title. */
  big?: boolean;
  children: React.ReactNode;
  /** Over everything, such as an error message. */
  overlay?: React.ReactNode;
}

/** Everything before the app itself: the brand on top, a sheet below. */
export const BrandScreen: React.FC<BrandScreenProps> = ({
  title,
  subtitle,
  big = false,
  children,
  overlay,
}) => {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const float = useSharedValue(0);
  useEffect(() => {
    float.value = withRepeat(withTiming(-8, { duration: 1600 }), -1, true);
  }, [float]);
  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: float.value }],
  }));

  return (
    <LinearGradient colors={gradients.brand} style={styles.fill}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.page, wide && styles.widePage]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View
            style={[
              styles.brand,
              { paddingTop: insets.top + space[6] },
              wide && styles.wideBrand,
            ]}
          >
            <Animated.View
              style={[styles.tile, big && styles.bigTile, floatStyle]}
            >
              <Image
                source={require("@/assets/images/icon.png")}
                accessibilityIgnoresInvertColors
                style={[styles.icon, big && styles.bigIcon]}
              />
            </Animated.View>
            <Txt
              variant={big ? "display" : "h1"}
              center
              color={palette.white}
              accessibilityRole="header"
            >
              {title}
            </Txt>
            {subtitle && (
              <Txt center color="#EEE9FF">
                {subtitle}
              </Txt>
            )}
          </View>
          <Animated.View
            entering={SlideInDown.duration(380)}
            style={[
              styles.sheet,
              !big && !wide && styles.grow,
              {
                backgroundColor: colors.surface,
                paddingBottom: insets.bottom + space[6],
              },
              wide && styles.card,
            ]}
          >
            {children}
          </Animated.View>
        </ScrollView>
        {overlay}
      </KeyboardAvoidingView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1 },
  // Side by side: the brand, and a card to fill in.
  widePage: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space[8],
    padding: space[8],
  },
  wideBrand: { flexGrow: 0, width: 420 },
  card: {
    width: 440,
    padding: space[7],
    paddingBottom: space[7],
    borderRadius: radius.xl,
  },
  brand: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space[4],
    padding: space[6],
  },
  tile: {
    width: 84,
    height: 84,
    borderRadius: radius.lg,
    backgroundColor: palette.violet,
    shadowColor: palette.ink,
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  bigTile: {
    width: 156,
    height: 156,
    borderRadius: 36,
    marginBottom: space[5],
  },
  icon: { width: 84, height: 84, borderRadius: radius.lg },
  bigIcon: { width: 156, height: 156, borderRadius: 36 },
  sheet: {
    gap: space[5],
    padding: space[6],
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  grow: { flexGrow: 4 },
});
