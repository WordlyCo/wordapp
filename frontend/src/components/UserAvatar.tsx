import React from "react";
import { Avatar } from "react-native-paper";
import { photoUrl } from "@/lib/api";
import { palette } from "@/src/theme";

type Props = {
  /** What the backend sends as profilePictureUrl. */
  path?: string | null;
  /** A photo on this phone that isn't uploaded yet. */
  localUri?: string | null;
  size?: number;
  /** Behind the icon, for someone without a photo. */
  color?: string;
};

export const UserAvatar = ({
  path,
  localUri,
  size = 120,
  color = palette.violet,
}: Props) => {
  const uri = localUri ?? photoUrl(path);
  return uri ? (
    <Avatar.Image size={size} source={{ uri }} />
  ) : (
    <Avatar.Icon
      size={size}
      icon="account"
      color={palette.white}
      style={{ backgroundColor: color }}
    />
  );
};
