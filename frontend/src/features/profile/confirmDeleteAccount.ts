import { confirm, tell } from "@/src/platform";
import { useStore } from "@/src/stores/store";

export const confirmDeleteAccount = () =>
  confirm(
    "Delete Account",
    "Are you sure you want to delete your account? This action cannot be undone.",
    "Delete",
    async () => {
      const problem = await useStore.getState().deleteAccount();
      if (problem) tell("Delete Account", problem);
    }
  );
