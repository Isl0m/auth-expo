import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Radius, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import {
  createTelegramSession,
  getTelegramBotUrl,
  waitForTelegramLogin,
} from "@/lib/auth";

export default function TelegramScreen() {
  const colors = useTheme();
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openTelegram = async () => {
    setError(null);
    try {
      const sessionCode = await createTelegramSession();
      Linking.openURL(getTelegramBotUrl(sessionCode));
      setWaiting(true);
      await waitForTelegramLogin(sessionCode);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setWaiting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.text }]}>
        Login with Telegram
      </Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        1. Open our Telegram bot{"\n"}
        2. Tap “Share phone number”{"\n"}
        3. Come back — you’ll be signed in automatically
      </Text>

      {waiting ? (
        <View style={styles.waiting}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.waitingText, { color: colors.textSecondary }]}>
            Waiting for confirmation…
          </Text>
        </View>
      ) : (
        <Pressable
          onPress={openTelegram}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={[styles.buttonLabel, { color: colors.onPrimary }]}>
            Open Telegram
          </Text>
        </Pressable>
      )}

      {error && (
        <Text style={[styles.error, { color: colors.error }]}>{error}</Text>
      )}

      <Pressable onPress={() => router.back()}>
        <Text style={[styles.cancel, { color: colors.textSecondary }]}>
          Cancel
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: Spacing.lg,
    paddingTop: Spacing.xl,
    alignItems: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 24,
    textAlign: "center",
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  button: {
    borderRadius: Radius.md,
    paddingVertical: 14,
    paddingHorizontal: Spacing.xl,
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: "600",
  },
  waiting: {
    alignItems: "center",
    gap: Spacing.md,
  },
  waitingText: {
    fontSize: 15,
  },
  cancel: {
    fontSize: 15,
    fontWeight: "600",
    marginTop: Spacing.xl,
  },
  error: {
    fontSize: 14,
    textAlign: "center",
    marginTop: Spacing.md,
  },
});
