import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Text } from "react-native-paper";
import { signUp } from "@/lib/cognito";
import {
  AuthScreen,
  cleanEmail,
  EmailField,
  PasswordField,
  SubmitButton,
  useFormAction,
} from "@/src/features/auth/AuthScreen";
import { useAuthNavigation } from "@/src/features/auth/navigation";
import { VerifyEmail } from "@/src/features/auth/VerifyEmail";

export default function RegisterScreen() {
  const { goToLogin } = useAuthNavigation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const form = useFormAction();

  const register = () =>
    form.run(async () => {
      const address = cleanEmail(email);
      if (!password) throw new Error("Please choose a password.");
      if (password !== confirmPassword)
        throw new Error("Passwords do not match.");
      await signUp(address, password);
      setNeedsCode(true);
    });

  if (needsCode) {
    return (
      <VerifyEmail
        email={email.trim()}
        password={password}
        onBack={() => setNeedsCode(false)}
      />
    );
  }

  return (
    <AuthScreen
      title="Create your account"
      subtitle="Learn words. Beat your friends."
      form={form}
    >
      <EmailField value={email} onChangeText={setEmail} />
      <PasswordField value={password} onChangeText={setPassword} isNew />
      <PasswordField
        label="Confirm Password"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        onSubmitEditing={register}
        isNew
      />
      <Text variant="bodySmall">
        At least 8 characters, with a capital letter, a small letter and a
        number.
      </Text>
      <SubmitButton form={form} icon="account-plus" onPress={register}>
        Create account
      </SubmitButton>
      <View style={styles.row}>
        <Text variant="bodyMedium">Already have an account?</Text>
        <Button onPress={goToLogin}>Log in</Button>
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
});
