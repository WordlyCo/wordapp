import React, { useState } from "react";
import { Button } from "react-native-paper";
import { confirmSignUp, resendCode } from "@/lib/cognito";
import { signIn } from "@/lib/session";
import {
  AuthScreen,
  CodeField,
  SubmitButton,
  useFormAction,
} from "./AuthScreen";

type Props = { email: string; password: string; onBack: () => void };

/** Last step of signing up. AuthProvider takes over once we're signed in. */
export const VerifyEmail = ({ email, password, onBack }: Props) => {
  const [code, setCode] = useState("");
  const [isConfirmed, setIsConfirmed] = useState(false);
  const form = useFormAction();

  const verify = () =>
    form.run(async () => {
      if (!isConfirmed) {
        await confirmSignUp(email, code.trim());
        // A code works only once, so don't send it again if signing in fails.
        setIsConfirmed(true);
      }
      await signIn(email, password);
    });

  const sendAgain = () =>
    form.run(async () => {
      await resendCode(email);
      form.setMessage({ text: "We sent a new code.", type: "success" });
    });

  return (
    <AuthScreen
      title="Verify Your Email"
      subtitle={`Enter the code we sent to ${email}`}
      form={form}
    >
      <CodeField value={code} onChangeText={setCode} />
      <SubmitButton form={form} icon="check" onPress={verify}>
        Verify Email
      </SubmitButton>
      <Button onPress={sendAgain} disabled={form.busy}>
        Send a new code
      </Button>
      <Button onPress={onBack} disabled={form.busy}>
        Back
      </Button>
    </AuthScreen>
  );
};
