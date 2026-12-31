import { useAppTheme } from "@/src/contexts/ThemeContext";
import { fonts } from "@/src/theme";
import React from "react";
import { Searchbar } from "react-native-paper";

interface SearchBoxProps {
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
}

export const SearchBox: React.FC<SearchBoxProps> = (props) => {
  const { colors } = useAppTheme();
  return (
    <Searchbar
      {...props}
      autoCapitalize="none"
      autoCorrect={false}
      placeholderTextColor={colors.textSecondary}
      style={{ backgroundColor: colors.surfaceAlt }}
      inputStyle={{ fontFamily: fonts.body, color: colors.text }}
    />
  );
};
