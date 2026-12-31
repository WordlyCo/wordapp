import { useAppTheme } from "@/src/contexts/ThemeContext";
import { useWide } from "@/src/hooks/useWide";
import { radius, space } from "@/src/theme";
import React from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, { SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface SheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Drawn over everything, such as a RewardBurst. */
  overlay?: React.ReactNode;
}

/** A panel from the bottom of the screen. Tap above it to close. */
export const Sheet: React.FC<SheetProps> = ({
  visible,
  onClose,
  children,
  overlay,
}) => {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const wide = useWide();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={[styles.fill, wide && styles.middle]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={onClose}
        />
        <Animated.View
          entering={SlideInDown.duration(320)}
          style={[
            styles.sheet,
            wide && styles.box,
            { backgroundColor: colors.surface, maxHeight: height * 0.85 },
          ]}
        >
          {!wide && (
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
          )}
          <ScrollView
            bounces={false}
            contentContainerStyle={[
              styles.content,
              { paddingBottom: insets.bottom + space[5] },
            ]}
          >
            {children}
          </ScrollView>
        </Animated.View>
        {overlay}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: "flex-end" },
  middle: { justifyContent: "center", alignItems: "center" },
  box: { width: 480, borderRadius: radius.xl },
  backdrop: { backgroundColor: "#0F0C1DB3" },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: space[4],
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: radius.pill,
  },
  content: { padding: space[6], gap: space[5] },
});
