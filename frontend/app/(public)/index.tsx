import { startDemo } from "@/lib/session";
import { GameButton, IconName, Txt } from "@/src/components/ui";
import { BrandScreen } from "@/src/features/auth/BrandScreen";
import { useAuthNavigation } from "@/src/features/auth/navigation";
import { demo } from "@/src/demo";
import { useWide } from "@/src/hooks/useWide";
import { palette, radius, space } from "@/src/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, View } from "react-native";

// Shown in a browser, where there is no app store page to explain the app.
const REASONS: { icon: IconName; color: string; text: string }[] = [
  {
    icon: "lock-open-variant",
    color: palette.violet,
    text: "Crack a secret word every day",
  },
  {
    icon: "drama-masks",
    color: palette.coral,
    text: "Spot the real meaning among the fakes",
  },
  {
    icon: "cards",
    color: palette.goldDeep,
    text: "Turn every word you learn into a card",
  },
];

export default function WelcomeScreen() {
  const { goToLogin, goToRegister } = useAuthNavigation();
  const wide = useWide();
  return (
    <BrandScreen
      big
      title={"Learn words.\nBeat your friends."}
      subtitle="A few minutes a day is all it takes."
    >
      {wide &&
        REASONS.map(({ icon, color, text }) => (
          <View key={text} style={styles.reason}>
            <View style={[styles.icon, { backgroundColor: `${color}26` }]}>
              <MaterialCommunityIcons name={icon} size={26} color={color} />
            </View>
            <Txt variant="h3" style={styles.text}>
              {text}
            </Txt>
          </View>
        ))}
      {demo && (
        <GameButton
          title="Try the demo"
          icon="play"
          tone="mint"
          onPress={startDemo}
        />
      )}
      <GameButton title="Get started" onPress={goToRegister} />
      <GameButton title="I have an account" tone="quiet" onPress={goToLogin} />
    </BrandScreen>
  );
}

const styles = StyleSheet.create({
  reason: { flexDirection: "row", alignItems: "center", gap: space[4] },
  icon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1 },
});
