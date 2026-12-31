import * as Haptics from "expo-haptics";

/** The design tokens. Gold is for rewards only, mint means right, coral wrong. */
export const palette = {
  violet: "#6C4CF1",
  violetDeep: "#4B2FD1",
  violetSoft: "#EEE9FF",
  gold: "#FFC23D",
  goldDeep: "#E89B00",
  coral: "#FF5A6E",
  coralDeep: "#D43A50",
  mint: "#22C98E",
  mintDeep: "#149A6A",
  sky: "#3BB7FF",
  bronze: "#D08A57",
  silver: "#B9C4D6",
  /** Text on gold, mint, coral and the card tiers, where white is too faint. */
  ink: "#1B1530",
  white: "#FFFFFF",
};

export const modes = {
  light: {
    bg: "#F7F5FF",
    surface: "#FFFFFF",
    surfaceAlt: "#F0EDFA",
    border: "#E3DFF2",
    text: "#1B1530",
    textSecondary: "#5E5878",
    textMuted: "#9A94B3",
    /** Violet that stays readable as text on this background. */
    link: palette.violetDeep,
  },
  dark: {
    bg: "#0F0C1D",
    surface: "#1B1631",
    surfaceAlt: "#251F42",
    border: "#332B57",
    text: "#F5F2FF",
    textSecondary: "#B8B0D9",
    textMuted: "#7D7599",
    link: "#B3A4FF",
  },
};

export const gradients = {
  brand: ["#7B5CFF", "#4B2FD1"],
  reward: ["#FFD66B", "#E89B00"],
  heist: ["#1E1A4A", "#3A2B8C"],
} as const;

export const fonts = {
  heading: "Baloo2_800ExtraBold",
  title: "Baloo2_700Bold",
  body: "Inter_400Regular",
  medium: "Inter_500Medium",
  bold: "Inter_700Bold",
};

// Baloo's lines are taller than the design's, or the tops of letters get cut.
export const type = {
  display: { fontFamily: fonts.heading, fontSize: 40, lineHeight: 54 },
  h1: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 38 },
  h2: { fontFamily: fonts.title, fontSize: 22, lineHeight: 30 },
  h3: { fontFamily: fonts.title, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
  button: { fontFamily: fonts.title, fontSize: 18, lineHeight: 24 },
  number: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 33 },
};

export const space = [0, 2, 4, 8, 12, 16, 24, 32, 48] as const;
export const radius = { sm: 8, md: 14, lg: 20, xl: 28, pill: 999 };
export const buttonEdge = 4;

export const motion = {
  springTap: { damping: 15, stiffness: 400, mass: 0.6 },
  springPop: { damping: 10, stiffness: 220, mass: 0.8 },
  springSoft: { damping: 20, stiffness: 160 },
  stagger: 60,
};

export const haptics = {
  tap: () => Haptics.selectionAsync(),
  correct: () =>
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  wrong: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  reward: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy),
  clueFlip: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
};
