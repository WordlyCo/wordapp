import { Platform, useWindowDimensions } from "react-native";

/** Widest the pages get in a browser. */
export const PAGE = 1040;
/** Games and forms, which are hard to use when they are wide. */
export const COLUMN = 640;
/** The side menu. */
export const MENU = 240;

/** True in a computer-sized browser window. Never true in the phone apps. */
export const useWide = () => {
  const { width } = useWindowDimensions();
  return Platform.OS === "web" && width >= 900;
};
