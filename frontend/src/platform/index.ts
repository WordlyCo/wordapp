/** Things a phone and a browser do differently. index.web.ts is the browser's. */
import { File } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import { Alert, Share } from "react-native";

/** What we call ourselves. The website already uses the new name. */
export const APP_NAME = "WordApp";

export const readSecret = (key: string) => SecureStore.getItemAsync(key);
export const saveSecret = (key: string, value: string) =>
  SecureStore.setItemAsync(key, value);
export const deleteSecret = (key: string) => SecureStore.deleteItemAsync(key);

export const readFile = (uri: string): Promise<BodyInit> =>
  new File(uri).bytes();

export const shareText = async (message: string) => {
  await Share.share({ message });
};

export const tell = (title: string, message: string) =>
  Alert.alert(title, message);

/** Ask before doing something that can't be undone. */
export const confirm = (
  title: string,
  message: string,
  action: string,
  onConfirm: () => void
) =>
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: action, style: "destructive", onPress: onConfirm },
  ]);
