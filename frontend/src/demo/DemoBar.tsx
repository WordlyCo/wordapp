import { signOut, useSession } from "@/lib/session";
import { Txt } from "@/src/components/ui";
import { demo } from "@/src/demo";
import { palette, space } from "@/src/theme";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

/** Says this is the demo, and how to leave it. */
export const DemoBar: React.FC = () => {
  const signedIn = useSession((state) => state.status === "signedIn");
  if (!signedIn || !demo?.isOn()) return null;
  return (
    <View style={styles.bar}>
      <Txt variant="caption" color={palette.white} style={styles.text}>
        You're in the demo. Play all you like, nothing is saved.
      </Txt>
      <Pressable accessibilityRole="button" onPress={signOut} hitSlop={12}>
        <Txt variant="caption" color={palette.white} style={styles.leave}>
          Leave demo
        </Txt>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space[4],
    paddingVertical: space[3],
    paddingHorizontal: space[4],
    backgroundColor: palette.violetDeep,
  },
  text: { flexShrink: 1 },
  leave: { textDecorationLine: "underline" },
});
