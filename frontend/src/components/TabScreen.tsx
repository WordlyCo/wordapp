import { Txt } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { PAGE, useWide } from "@/src/hooks/useWide";
import { space } from "@/src/theme";
import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface TabScreenProps {
  title?: string;
  /** Next to the title. */
  action?: React.ReactNode;
  children: React.ReactNode;
}

/** One of the four tabs, clear of the notch. */
export const TabScreen: React.FC<TabScreenProps> = ({
  title,
  action,
  children,
}) => {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: colors.bg, paddingTop: insets.top },
      ]}
    >
      <View style={[styles.screen, wide && styles.wide]}>
        {title && (
          <View style={styles.header}>
            <Txt variant="h1" accessibilityRole="header" style={styles.title}>
              {title}
            </Txt>
            {action}
          </View>
        )}
        {children}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  wide: {
    width: "100%",
    maxWidth: PAGE,
    alignSelf: "center",
    paddingTop: space[6],
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    paddingHorizontal: space[5],
  },
  title: { flex: 1 },
});
