import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Text } from "react-native-paper";
import { CognitoError, resendCode } from "@/lib/cognito";
import { signIn } from "@/lib/session";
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

export default function LoginScreen() {
  const { goToRegister, goToForgotPassword } = useAuthNavigation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const form = useFormAction();

  const login = () =>
    form.run(async () => {
      const address = cleanEmail(email);
      if (!password) throw new Error("Please enter your password.");
      try {
        await signIn(address, password);
      } catch (error) {
        const unverified =
          error instanceof CognitoError &&
          error.code === "UserNotConfirmedException";
        if (!unverified) throw error;
        // They signed up but never entered the code, so carry on from there.
        await resendCode(address);
        setNeedsCode(true);
      }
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
      title="Welcome back"
      subtitle="Your words missed you."
      form={form}
    >
      <EmailField value={email} onChangeText={setEmail} />
      <PasswordField
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={login}
      />
      <SubmitButton form={form} icon="login" onPress={login}>
        Sign in
      </SubmitButton>
      <Button onPress={goToForgotPassword}>Forgot your password?</Button>
      <View style={styles.row}>
        <Text variant="bodyMedium">Don&apos;t have an account?</Text>
        <Button onPress={goToRegister}>Sign up</Button>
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
