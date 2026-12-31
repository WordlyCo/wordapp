import React, { useState } from "react";
import { TextInput } from "react-native-paper";
import { CustomSnackbar } from "@/src/components/CustomSnackbar";
import { GameButton, IconName, Slots } from "@/src/components/ui";
import { BrandScreen } from "./BrandScreen";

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
export const AuthScreen = ({ title, subtitle, form, children }: Props) => (
  <BrandScreen
    title={title}
    subtitle={subtitle}
    overlay={
      <CustomSnackbar
        visible={Boolean(form.message)}
        message={form.message?.text ?? ""}
        type={form.message?.type}
        onDismiss={() => form.setMessage(null)}
      />
    }
  >
    {children}
  </BrandScreen>
);

type FieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  /** What the keyboard's return key does. */
  onSubmitEditing?: () => void;
};

export const EmailField = (props: FieldProps) => (
  <TextInput
    mode="outlined"
    label="Email"
    autoCapitalize="none"
    autoComplete="email"
    autoCorrect={false}
    keyboardType="email-address"
    textContentType="username"
    returnKeyType={props.onSubmitEditing ? "go" : undefined}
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
      returnKeyType={props.onSubmitEditing ? "go" : undefined}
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

const CODE_LENGTH = 6;

export const CodeField = ({ value, onChangeText }: FieldProps) => (
  <Slots
    label="Code from the email"
    length={CODE_LENGTH}
    value={value}
    // Codes are often pasted with spaces in them.
    maxLength={CODE_LENGTH * 2}
    onChangeText={(text) =>
      onChangeText(text.replace(/\D/g, "").slice(0, CODE_LENGTH))
    }
    keyboardType="number-pad"
    autoComplete="one-time-code"
    textContentType="oneTimeCode"
  />
);

export const SubmitButton = ({
  form,
  children,
  ...props
}: {
  form: ReturnType<typeof useFormAction>;
  icon: IconName;
  onPress: () => void;
  children: string;
}) => <GameButton title={children} loading={form.busy} {...props} />;

/** Emails are matched by Cognito exactly as typed, stray spaces included. */
export const cleanEmail = (email: string) => {
  const cleaned = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned))
    throw new Error("Please enter a valid email address.");
  return cleaned;
};
