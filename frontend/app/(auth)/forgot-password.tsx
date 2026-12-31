import React, { useState } from "react";
import { Button } from "react-native-paper";
import { forgotPassword, resetPassword } from "@/lib/cognito";
import { signIn } from "@/lib/session";
import {
  AuthScreen,
  cleanEmail,
  CodeField,
  EmailField,
  PasswordField,
  SubmitButton,
  useFormAction,
} from "@/src/features/auth/AuthScreen";
import { useAuthNavigation } from "@/src/features/auth/navigation";

export default function ForgotPasswordScreen() {
  const { goToLogin } = useAuthNavigation();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<"email" | "code" | "done">("email");
  const form = useFormAction();

  const sendCode = () =>
    form.run(async () => {
      await forgotPassword(cleanEmail(email));
      setStep("code");
    });

  const savePassword = () =>
    form.run(async () => {
      if (!password) throw new Error("Please choose a new password.");
      if (step === "code") {
        await resetPassword(email.trim(), code.trim(), password);
        // The code is used up, so a retry should only sign in.
        setStep("done");
      }
      await signIn(email.trim(), password);
    });

  if (step === "email") {
    return (
      <AuthScreen
        title="Reset your password"
        subtitle="We'll email you a code to choose a new password"
        form={form}
      >
        <EmailField
          value={email}
          onChangeText={setEmail}
          onSubmitEditing={sendCode}
        />
        <SubmitButton form={form} icon="email" onPress={sendCode}>
          Send code
        </SubmitButton>
        <Button onPress={goToLogin}>Back to sign in</Button>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="New password"
      subtitle={`If ${email.trim()} has an account, a code is on its way`}
      form={form}
    >
      <CodeField value={code} onChangeText={setCode} />
      <PasswordField
        label="New Password"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={savePassword}
        isNew
      />
      <SubmitButton form={form} icon="check" onPress={savePassword}>
        Save and sign in
      </SubmitButton>
      <Button onPress={() => setStep("email")} disabled={form.busy}>
        Send a new code
      </Button>
    </AuthScreen>
  );
}
