import { useRouter } from "expo-router";

export enum AuthScreens {
  WELCOME = "(public)/",
  LOGIN = "(auth)",
  REGISTER = "(auth)/register",
  FORGOT_PASSWORD = "(auth)/forgot-password",
  ONBOARDING = "(auth)/onboarding",
}

export const useAuthNavigation = () => {
  const router = useRouter();

  const navigateTo = (screen: AuthScreens) => {
    router.push(screen as any);
  };

  return {
    navigateTo,
    goToWelcome: () => navigateTo(AuthScreens.WELCOME),
    goToLogin: () => navigateTo(AuthScreens.LOGIN),
    goToRegister: () => navigateTo(AuthScreens.REGISTER),
    goToForgotPassword: () => navigateTo(AuthScreens.FORGOT_PASSWORD),
    goToOnboarding: () => navigateTo(AuthScreens.ONBOARDING),
  };
};
