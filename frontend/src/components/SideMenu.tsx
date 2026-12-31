import { IconName, Txt } from "@/src/components/ui";
import { APP_NAME } from "@/src/platform";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { MENU } from "@/src/hooks/useWide";
import { palette, radius, space } from "@/src/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Href, usePathname, useRouter } from "expo-router";
import React from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";

const PLACES: { title: string; icon: IconName; path: string; route: Href }[] = [
  {
    title: "Home",
    icon: "home-variant",
    path: "/home",
    route: "/(protected)/(tabs)/home",
  },
  {
    title: "Play",
    icon: "gamepad-variant",
    path: "/play",
    route: "/(protected)/(tabs)/play",
  },
  {
    title: "Collection",
    icon: "cards",
    path: "/progress",
    route: "/(protected)/(tabs)/progress",
  },
  {
    title: "Word lists",
    icon: "book-open-variant",
    path: "/store",
    route: "/(protected)/(tabs)/store",
  },
  {
    title: "My lists",
    icon: "bookmark-multiple",
    path: "/bank",
    route: "/(protected)/(tabs)/bank",
  },
  {
    title: "Profile",
    icon: "account-circle",
    path: "/profile",
    route: "/(protected)/(tabs)/profile",
  },
];

/** Replaces the tab bar in a wide browser window. */
export const SideMenu: React.FC = () => {
  const { colors } = useAppTheme();
  const router = useRouter();
  const here = usePathname();
  return (
    <View
      role="navigation"
      style={[
        styles.menu,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.brand}>
        <Image
          source={require("@/assets/images/icon.png")}
          style={styles.logo}
          accessibilityIgnoresInvertColors
        />
        <Txt variant="h2">{APP_NAME}</Txt>
      </View>
      {PLACES.map(({ title, icon, path, route }) => {
        const on = here.startsWith(path);
        return (
          <Pressable
            key={title}
            role="link"
            aria-current={on ? "page" : undefined}
            onPress={() => router.navigate(route)}
            style={(state) => [
              styles.place,
              "hovered" in state &&
                Boolean(state.hovered) && {
                  backgroundColor: colors.surfaceAlt,
                },
              on && { backgroundColor: palette.violet },
            ]}
          >
            <MaterialCommunityIcons
              name={icon}
              size={24}
              color={on ? palette.white : colors.textSecondary}
            />
            <Txt variant="h3" color={on ? palette.white : colors.text}>
              {title}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  menu: { width: MENU, padding: space[5], gap: space[2], borderRightWidth: 1 },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
    paddingHorizontal: space[3],
    paddingTop: space[3],
    paddingBottom: space[6],
  },
  logo: { width: 40, height: 40, borderRadius: 10 },
  place: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
    minHeight: 48,
    paddingHorizontal: space[4],
    borderRadius: radius.md,
  },
});
