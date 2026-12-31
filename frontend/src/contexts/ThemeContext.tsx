import React, { createContext, useContext, useMemo } from "react";
import {
  configureFonts,
  MD3LightTheme,
  MD3DarkTheme,
  Provider as PaperProvider,
} from "react-native-paper";
import { useColorScheme } from "react-native";
import { useStore } from "@/src/stores/store";
import { fonts, modes, palette, radius } from "@/src/theme";

const paperFonts = (() => {
  const base = configureFonts({ config: { fontFamily: fonts.body } });
  const heading = { fontFamily: fonts.title, fontWeight: "700" as const };
  const strong = { fontFamily: fonts.bold, fontWeight: "700" as const };
  return {
    ...base,
    displayLarge: { ...base.displayLarge, ...heading },
    displayMedium: { ...base.displayMedium, ...heading },
    displaySmall: { ...base.displaySmall, ...heading },
    headlineLarge: { ...base.headlineLarge, ...heading },
    headlineMedium: { ...base.headlineMedium, ...heading },
    headlineSmall: { ...base.headlineSmall, ...heading },
    titleLarge: { ...base.titleLarge, ...heading },
    titleMedium: { ...base.titleMedium, ...strong },
    labelLarge: { ...base.labelLarge, ...strong },
  };
})();

/** Our tokens, plus the names react-native-paper and older screens use. */
const makeTheme = (dark: boolean) => {
  const base = dark ? MD3DarkTheme : MD3LightTheme;
  const mode = dark ? modes.dark : modes.light;
  // Plain violet is too dark to read on the dark background.
  const primary = dark ? "#8B74FF" : palette.violet;
  const soft = dark ? mode.border : palette.violetSoft;
  const onSoft = dark ? "#DDD5FF" : palette.violetDeep;
  return {
    ...base,
    dark,
    fonts: paperFonts,
    roundness: radius.md / 4,
    colors: {
      ...base.colors,
      ...palette,
      ...mode,

      primary,
      onPrimary: palette.white,
      primaryContainer: soft,
      onPrimaryContainer: onSoft,
      secondary: palette.mintDeep,
      onSecondary: palette.white,
      secondaryContainer: soft,
      onSecondaryContainer: onSoft,
      tertiary: palette.goldDeep,
      onTertiary: palette.ink,
      tertiaryContainer: mode.surfaceAlt,
      onTertiaryContainer: mode.text,

      success: palette.mint,
      warning: palette.goldDeep,
      info: palette.sky,
      error: dark ? palette.coral : palette.coralDeep,
      onError: palette.white,
      errorContainer: mode.surfaceAlt,
      onErrorContainer: mode.text,
      progress: palette.mint,

      background: mode.bg,
      onBackground: mode.text,
      surface: mode.surface,
      onSurface: mode.text,
      surfaceVariant: mode.surfaceAlt,
      onSurfaceVariant: mode.textSecondary,
      outline: mode.border,
      outlineVariant: mode.border,
      elevation: {
        level0: "transparent",
        level1: mode.surface,
        level2: mode.surface,
        level3: mode.surface,
        level4: mode.surface,
        level5: mode.surface,
      },

      streak: palette.coral,
      difficulty: {
        beginner: dark ? palette.mint : "#0E7A53",
        intermediate: dark ? palette.gold : "#8F5E00",
        advanced: dark ? palette.coral : "#B8283D",
        default: mode.textSecondary,
      } as Record<string, string>,
    },
  };
};

const lightTheme = makeTheme(false);
const darkTheme = makeTheme(true);

export type AppColors = typeof lightTheme.colors;

export type AppThemeContextType = {
  dark: boolean;
  colors: AppColors;
  setUserPreference: (t: "light" | "dark") => void;
};
const AppThemeContext = createContext<AppThemeContextType>({
  dark: false,
  colors: lightTheme.colors,
  setUserPreference: () => {},
});
export const useAppTheme = () => useContext(AppThemeContext);

export const AppThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const user = useStore((s) => s.user);
  const updatePreferences = useStore((s) => s.updatePreferences);
  const system = useColorScheme();
  const userPref = (user?.preferences?.theme as "light" | "dark") ?? null;

  const theme = useMemo(() => {
    const scheme = userPref ?? system;
    return scheme === "dark" ? darkTheme : lightTheme;
  }, [system, userPref]);

  const setUserPreference = (t: "light" | "dark") => {
    updatePreferences({ theme: t });
  };

  return (
    <AppThemeContext.Provider
      value={{ dark: theme.dark, colors: theme.colors, setUserPreference }}
    >
      <PaperProvider theme={theme}>{children}</PaperProvider>
    </AppThemeContext.Provider>
  );
};

export default AppThemeProvider;
