import { Alert } from "react-native";
import { useStore } from "@/src/stores/store";

export const confirmDeleteAccount = () =>
  Alert.alert(
    "Delete Account",
    "Are you sure you want to delete your account? This action cannot be undone.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const problem = await useStore.getState().deleteAccount();
          if (problem) Alert.alert("Delete Account", problem);
        },
      },
    ]
  );
