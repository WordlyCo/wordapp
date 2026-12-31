import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Button, Text, TextInput } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomSnackbar } from "@/src/components/CustomSnackbar";
import { useAppTheme } from "@/src/contexts/ThemeContext";

/** Runs a form's action: one at a time, showing any problem to the user. */
export const useFormAction = () => {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  const run = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : String(error),
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  return { busy, run, message, setMessage };
};

type Props = {
  title: string;
  subtitle: string;
  form: ReturnType<typeof useFormAction>;
  children: React.ReactNode;
};

/** The shared look of every sign-in screen. */
export const AuthScreen = ({ title, subtitle, form, children }: Props) => {
  const { colors } = useAppTheme();
  return (
    <SafeAreaView
      style={[styles.fill, { backgroundColor: colors.background }]}
      edges={["top"]}
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {/* Keeps messages above the keyboard, which would cover them. */}
        <View style={styles.fill}>
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            <View style={styles.header}>
              <Text variant="headlineLarge" style={styles.title}>
                {title}
              </Text>
              <Text variant="bodyMedium" style={styles.subtitle}>
                {subtitle}
              </Text>
            </View>
            <View style={styles.form}>{children}</View>
          </ScrollView>
          <CustomSnackbar
            visible={Boolean(form.message)}
            message={form.message?.text ?? ""}
            type={form.message?.type}
            onDismiss={() => form.setMessage(null)}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

type FieldProps = { value: string; onChangeText: (text: string) => void };

export const EmailField = (props: FieldProps) => (
  <TextInput
    mode="outlined"
    label="Email"
    autoCapitalize="none"
    autoComplete="email"
    autoCorrect={false}
    keyboardType="email-address"
    textContentType="username"
    {...props}
  />
);

export const PasswordField = ({
  label = "Password",
  isNew = false,
  ...props
}: FieldProps & { label?: string; isNew?: boolean }) => {
  const [hidden, setHidden] = useState(true);
  return (
    <TextInput
      mode="outlined"
      label={label}
      secureTextEntry={hidden}
      autoCapitalize="none"
      autoComplete={isNew ? "new-password" : "current-password"}
      textContentType={isNew ? "newPassword" : "password"}
      right={
        <TextInput.Icon
          icon={hidden ? "eye" : "eye-off"}
          accessibilityLabel={hidden ? "Show password" : "Hide password"}
          onPress={() => setHidden(!hidden)}
        />
      }
      {...props}
    />
  );
};

export const CodeField = (props: FieldProps) => (
  <TextInput
    mode="outlined"
    label="Code from the email"
    keyboardType="number-pad"
    autoComplete="one-time-code"
    textContentType="oneTimeCode"
    {...props}
  />
);

export const SubmitButton = ({
  form,
  ...props
}: {
  form: ReturnType<typeof useFormAction>;
  icon: string;
  onPress: () => void;
  children: string;
}) => (
  <Button
    mode="contained"
    style={styles.submit}
    contentStyle={styles.submitContent}
    loading={form.busy}
    disabled={form.busy}
    {...props}
  />
);

/** Emails are matched by Cognito exactly as typed, stray spaces included. */
export const cleanEmail = (email: string) => {
  const cleaned = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned))
    throw new Error("Please enter a valid email address.");
  return cleaned;
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    flexGrow: 1,
    gap: 15,
    paddingHorizontal: 24,
    paddingVertical: 20,
    paddingBottom: 40,
  },
  header: { alignItems: "center" },
  title: { textAlign: "center", fontWeight: "200" },
  subtitle: { textAlign: "center", marginTop: 8 },
  form: { gap: 12 },
  submit: { marginTop: 8 },
  submitContent: { height: 48 },
});
