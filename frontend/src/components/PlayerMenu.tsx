import { callApi } from "@/lib/api";
import { useAppTheme } from "@/src/contexts/ThemeContext";
import { fonts } from "@/src/theme";
import { ReportReason } from "@/src/types/games";
import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Button, IconButton, Text } from "react-native-paper";

const REASONS: { value: ReportReason; label: string }[] = [
  { value: "offensive", label: "It's offensive" },
  { value: "harassment", label: "It's bullying" },
  { value: "spam", label: "It's spam" },
  { value: "other", label: "Something else" },
];

type Step = "closed" | "menu" | "report" | "block" | "done";

interface PlayerMenuProps {
  player: { id: number; username: string };
  /** Set when this is about a fake definition instead of the player. */
  fakeId?: number | null;
  onBlocked?: () => void;
}

/** Report or block another player. */
export const PlayerMenu: React.FC<PlayerMenuProps> = ({
  player,
  fakeId,
  onBlocked,
}) => {
  const { colors } = useAppTheme();
  const [step, setStep] = useState<Step>("closed");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);

  const open = () => {
    setMessage(null);
    setStep("menu");
  };

  const close = () => {
    setStep("closed");
    if (blocked) onBlocked?.();
  };

  const send = async (path: string, body: object, thanks: string) => {
    setBusy(true);
    const { error } = await callApi(path, "POST", body);
    setBusy(false);
    setMessage(error ?? thanks);
    if (!error) setStep("done");
    return !error;
  };

  const report = (reason: ReportReason) =>
    send(
      "/safety/reports",
      { userId: player.id, fakeId, reason },
      "Thanks for telling us. We'll take a look."
    );

  const block = async () => {
    const done = await send(
      "/safety/blocks",
      { userId: player.id },
      `You won't see ${player.username} any more. You can undo this in Settings.`
    );
    if (done) setBlocked(true);
  };

  const titles: Record<Step, string> = {
    closed: "",
    menu: player.username,
    report: fakeId ? "Report this definition" : `Report ${player.username}`,
    block: `Block ${player.username}?`,
    done: "Done",
  };

  return (
    <>
      <IconButton
        icon="dots-horizontal"
        accessibilityLabel={`Report or block ${player.username}`}
        onPress={open}
      />
      <Modal
        transparent
        animationType="fade"
        visible={step !== "closed"}
        onRequestClose={close}
      >
        <View style={styles.screen}>
          <Pressable
            accessibilityLabel="Close"
            style={styles.backdrop}
            onPress={close}
          />
          <View
            accessibilityViewIsModal
            style={[styles.card, { backgroundColor: colors.surface }]}
          >
            <Text style={[styles.title, { color: colors.onSurface }]}>
              {titles[step]}
            </Text>
            {step === "menu" && (
              <>
                <Button icon="flag" onPress={() => setStep("report")}>
                  {fakeId ? "Report this definition" : "Report"}
                </Button>
                <Button
                  icon="block-helper"
                  textColor={colors.error}
                  onPress={() => setStep("block")}
                >
                  Block {player.username}
                </Button>
              </>
            )}
            {step === "report" &&
              REASONS.map(({ value, label }) => (
                <Button
                  key={value}
                  disabled={busy}
                  onPress={() => report(value)}
                >
                  {label}
                </Button>
              ))}
            {step === "block" && (
              <Text style={[styles.text, { color: colors.onSurface }]}>
                You won&apos;t see each other in friends, games or the leaderboard.
              </Text>
            )}
            {message && (
              <Text
                accessibilityLiveRegion="polite"
                style={[styles.text, { color: colors.onSurface }]}
              >
                {message}
              </Text>
            )}
            {step === "block" && (
              <Button
                mode="contained"
                buttonColor={colors.error}
                textColor={colors.onError}
                disabled={busy}
                onPress={block}
              >
                Block
              </Button>
            )}
            <Button disabled={busy} onPress={close}>
              {step === "done" ? "OK" : "Cancel"}
            </Button>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: "center", padding: 32 },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
  },
  card: { borderRadius: 24, padding: 20, gap: 8 },
  title: { fontFamily: fonts.title, fontSize: 20, textAlign: "center" },
  text: { textAlign: "center", marginVertical: 8 },
});
