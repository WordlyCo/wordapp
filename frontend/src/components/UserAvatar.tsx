import React from "react";
import { Avatar } from "react-native-paper";
import { photoUrl } from "@/lib/api";

type Props = {
  /** What the backend sends as profilePictureUrl. */
  path?: string | null;
  /** A photo on this phone that isn't uploaded yet. */
  localUri?: string | null;
  size?: number;
};

export const UserAvatar = ({ path, localUri, size = 120 }: Props) => {
  const uri = localUri ?? photoUrl(path);
  return uri ? (
    <Avatar.Image size={size} source={{ uri }} />
  ) : (
    <Avatar.Icon size={size} icon="account" />
  );
};
