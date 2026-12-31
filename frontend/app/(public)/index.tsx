import { GameButton } from "@/src/components/ui";
import { BrandScreen } from "@/src/features/auth/BrandScreen";
import { useAuthNavigation } from "@/src/features/auth/navigation";
import React from "react";

export default function WelcomeScreen() {
  const { goToLogin, goToRegister } = useAuthNavigation();
  return (
    <BrandScreen
      big
      title={"Learn words.\nBeat your friends."}
      subtitle="A few minutes a day is all it takes."
    >
      <GameButton title="Get started" onPress={goToRegister} />
      <GameButton title="I have an account" tone="quiet" onPress={goToLogin} />
    </BrandScreen>
  );
}
