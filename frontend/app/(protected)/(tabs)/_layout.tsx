import { SideMenu } from "@/src/components/SideMenu";
import type { IconName } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useWide } from "@/src/hooks/useWide";
import { fonts, haptics, motion, radius } from "@/src/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs, useRouter } from "expo-router";
import React, { useEffect } from "react";
import { Pressable, StyleSheet } from "react-native";
import { IconButton } from "react-native-paper";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: "home", title: "Home", icon: "home-variant" },
  { name: "play", title: "Play", icon: "gamepad-variant" },
  { name: "progress", title: "Collection", icon: "cards" },
  { name: "profile", title: "Profile", icon: "account-circle" },
];

const TabIcon: React.FC<{ icon: IconName; focused: boolean }> = ({
  icon,
  focused,
}) => {
  const { colors } = useAppTheme();
  const pop = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    pop.value = withSpring(focused ? 1 : 0, motion.springPop);
  }, [focused, pop]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pop.value * 0.12 }],
  }));
  return (
    <Animated.View
      style={[
        styles.icon,
        focused && { backgroundColor: colors.primaryContainer },
        style,
      ]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={24}
        color={focused ? colors.link : colors.textSecondary}
      />
    </Animated.View>
  );
};

export default function TabsLayout() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const wide = useWide();

  // Opened from Play, so they get a header with a way back and no tab.
  const wordScreen = (title: string) => ({
    href: null,
    title,
    headerShown: !wide,
    headerTitleAlign: "center" as const,
    headerShadowVisible: false,
    headerStyle: { backgroundColor: colors.bg },
    headerTitleStyle: {
      fontFamily: fonts.title,
      fontSize: 22,
      color: colors.text,
    },
    headerLeft: () => (
      <IconButton
        icon="arrow-left"
        accessibilityLabel="Back"
        iconColor={colors.text}
        onPress={() => router.back()}
      />
    ),
  });

  return (
    <Tabs
      backBehavior="history"
      tabBar={wide ? () => <SideMenu /> : undefined}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarPosition: wide ? "left" : "bottom",
        tabBarActiveTintColor: colors.link,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 64 + insets.bottom,
          paddingTop: 6,
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.bold,
          fontSize: 11,
          marginTop: 2,
        },
        tabBarButton: ({ onPress, ref, ...props }) => (
          <Pressable
            {...props}
            onPress={(event) => {
              haptics.tap();
              onPress?.(event);
            }}
          />
        ),
      }}
    >
      {TABS.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            // The default also counts the two screens without a tab.
            tabBarAccessibilityLabel: title,
            tabBarIcon: ({ focused }) => (
              <TabIcon icon={icon} focused={focused} />
            ),
          }}
        />
      ))}
      <Tabs.Screen name="store" options={wordScreen("Word lists")} />
      <Tabs.Screen name="bank" options={wordScreen("My lists")} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 52,
    height: 32,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
});
