import { PROFILE_BACKGROUND_COLORS } from "@/constants/profileColors";
import { CustomSnackbar } from "@/src/components/CustomSnackbar";
import { Dots, GameButton, Pressy, Txt } from "@/src/components/ui";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { BrandScreen } from "@/src/features/auth/BrandScreen";
import { useStore } from "@/src/stores/store";
import { palette, radius, space } from "@/src/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useState } from "react";
import { StyleSheet, useColorScheme, View } from "react-native";
import { Button, TextInput } from "react-native-paper";

const GOALS = [
  { words: 5, name: "Easygoing" },
  { words: 10, name: "Steady" },
  { words: 15, name: "Serious" },
  { words: 20, name: "Unstoppable" },
];

/** Two quick questions. The rest can be filled in later under Profile. */
export default function OnboardingScreen() {
  const { colors } = useAppTheme();
  const scheme = useColorScheme();
  const user = useStore((state) => state.user);
  const setHasOnboarded = useStore((state) => state.setHasOnboarded);
  const updateProfile = useStore((state) => state.updateProfile);
  const updatePreferences = useStore((state) => state.updatePreferences);

  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState(10);
  // The backend starts everyone with a made-up name such as learner-1a2b3c4d.
  const [username, setUsername] = useState(user?.username ?? "");
  const [color, setColor] = useState(PROFILE_BACKGROUND_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Streaks are counted in this time zone, so set it even when skipping.
  const phone = {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    theme: scheme === "light" ? ("light" as const) : ("dark" as const),
  };

  const finish = async () => {
    setSaving(true);
    const failure = await updateProfile({
      username: username.trim(),
      preferences: {
        ...phone,
        dailyWordGoal: goal,
        profileBackgroundColor: color,
      },
    });
    setSaving(false);
    if (failure) setProblem(failure);
    // AuthProvider moves on to the app once this is set.
    else setHasOnboarded(true);
  };

  const skip = () => {
    updatePreferences(phone);
    setHasOnboarded(true);
  };

  return (
    <BrandScreen
      title={step === 0 ? "Pick a daily goal" : "What should we call you?"}
      subtitle={
        step === 0
          ? "You can change it any time."
          : "Friends find you by this name."
      }
      overlay={
        <CustomSnackbar
          visible={Boolean(problem)}
          message={problem ?? ""}
          type="error"
          onDismiss={() => setProblem(null)}
        />
      }
    >
      <Dots total={2} current={step} results={[]} />
      {step === 0 ? (
        <>
          <View style={styles.goals}>
            {GOALS.map(({ words, name }) => {
              const on = words === goal;
              return (
                <Pressy
                  key={words}
                  accessibilityLabel={`${name}, ${words} words a day`}
                  accessibilityState={{ selected: on }}
                  onPress={() => setGoal(words)}
                >
                  <View
                    style={[
                      styles.goal,
                      {
                        backgroundColor: on
                          ? colors.primaryContainer
                          : colors.surface,
                        borderColor: on ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Txt variant="h3" style={styles.name}>
                      {name}
                    </Txt>
                    <Txt color={colors.textSecondary}>{words} words a day</Txt>
                  </View>
                </Pressy>
              );
            })}
          </View>
          <GameButton title="Next" onPress={() => setStep(1)} />
        </>
      ) : (
        <>
          <TextInput
            mode="outlined"
            label="Username"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={30}
          />
          <Txt variant="h3">Your color</Txt>
          <View style={styles.colors}>
            {PROFILE_BACKGROUND_COLORS.map((option, index) => (
              <Pressy
                key={option}
                accessibilityLabel={`Color ${index + 1}`}
                accessibilityState={{ selected: option === color }}
                onPress={() => setColor(option)}
              >
                <View style={[styles.color, { backgroundColor: option }]}>
                  {option === color && (
                    <MaterialCommunityIcons
                      name="check-bold"
                      size={26}
                      color={palette.white}
                    />
                  )}
                </View>
              </Pressy>
            ))}
          </View>
          <GameButton
            title="Let's play"
            loading={saving}
            disabled={!username.trim()}
            onPress={finish}
          />
          <Button disabled={saving} onPress={() => setStep(0)}>
            Back
          </Button>
        </>
      )}
      <Button disabled={saving} onPress={skip}>
        Skip for now
      </Button>
    </BrandScreen>
  );
}

const styles = StyleSheet.create({
  goals: { gap: space[4] },
  goal: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 56,
    paddingHorizontal: space[5],
    borderRadius: radius.lg,
    borderWidth: 2,
  },
  name: { flex: 1 },
  colors: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: space[4],
  },
  color: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
});
