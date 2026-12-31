import * as ImagePicker from "expo-image-picker";

/**
 * Let the user choose and crop a photo. The system picker shows the app only
 * the photo they choose, so there is no permission to ask for.
 */
export const pickPhoto = async (): Promise<string | null> => {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
  });
  return result.canceled ? null : result.assets[0].uri;
};
