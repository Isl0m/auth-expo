import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AuthButton } from "@/components/auth-button";
import { Divider } from "@/components/divider";
import { Radius, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import {
  sendMagicLink,
  signInWithFacebook,
  signInWithGoogle,
} from "@/lib/auth";

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

type Provider = "google" | "facebook" | "email" | null;

export default function SignInScreen() {
  const colors = useTheme();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState<Provider>(null);
  const [error, setError] = useState<string | null>(null);
  const [linkSent, setLinkSent] = useState(false);

  const withLoading = async (
    provider: Provider,
    action: () => Promise<void>,
  ) => {
    setError(null);
    setLoading(provider);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(null);
    }
  };

  const handleGoogle = () => withLoading("google", signInWithGoogle);

  const handleFacebook = () => withLoading("facebook", signInWithFacebook);

  const handleEmail = () => {
    if (!EMAIL_REGEX.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    return withLoading("email", async () => {
      await sendMagicLink(email.trim());
      setLinkSent(true);
    });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <Image
            source={require("@/assets/images/icon.png")}
            style={styles.logo}
          />
          <Text style={[styles.title, { color: colors.text }]}>Sign in</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Choose how you want to continue
          </Text>

          <View style={styles.buttons}>
            <AuthButton
              label="Continue with Google"
              icon="google"
              onPress={handleGoogle}
              loading={loading === "google"}
            />
            <AuthButton
              label="Continue with Facebook"
              icon="facebook"
              onPress={handleFacebook}
              loading={loading === "facebook"}
            />
            <AuthButton
              label="Continue with Telegram"
              icon="telegram"
              onPress={() => router.push("/telegram")}
            />
          </View>

          <Divider />

          <TextInput
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              setError(null);
              setLinkSent(false);
            }}
            placeholder="you@example.com"
            placeholderTextColor={colors.textSecondary}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
          />
          <Pressable
            onPress={handleEmail}
            disabled={loading !== null}
            style={({ pressed }) => [
              styles.primaryButton,
              {
                backgroundColor: colors.primary,
                opacity: pressed || loading ? 0.7 : 1,
              },
            ]}
          >
            <Text style={[styles.primaryLabel, { color: colors.onPrimary }]}>
              {loading === "email" ? "Sending link…" : "Send magic link"}
            </Text>
          </Pressable>

          {linkSent && !error && (
            <Text style={[styles.error, { color: colors.textSecondary }]}>
              Link sent! Open the email on this phone and tap the link to sign
              in.
            </Text>
          )}
          {error && (
            <Text style={[styles.error, { color: colors.error }]}>{error}</Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: Spacing.lg,
    maxWidth: 420,
    width: "100%",
    alignSelf: "center",
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: Radius.md,
    alignSelf: "center",
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    textAlign: "center",
    marginTop: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  buttons: {
    gap: Spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    fontSize: 16,
    marginBottom: Spacing.sm,
  },
  primaryButton: {
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryLabel: {
    fontSize: 16,
    fontWeight: "600",
  },
  error: {
    marginTop: Spacing.md,
    textAlign: "center",
    fontSize: 14,
  },
});
