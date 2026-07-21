import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Radius, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { signOut } from "@/lib/auth";
import { auth } from "@/lib/firebase";

export default function HomeScreen() {
  const colors = useTheme();
  const user = auth.currentUser;

  const handleSignOut = async () => {
    await signOut();
    router.replace("/");
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.container}>
        {user?.photoURL ? (
          <Image source={{ uri: user.photoURL }} style={styles.avatar} />
        ) : (
          <Text style={styles.emoji}>🎉</Text>
        )}
        <Text style={[styles.title, { color: colors.text }]}>
          {user?.displayName ?? "You’re signed in"}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {user
            ? `${user.email ?? user.phoneNumber ?? "no email"} · via ${
                user.providerData[0]?.providerId ??
                (user.uid.startsWith("tg:") ? "telegram" : "unknown")
              }`
            : "This is where your app starts."}
        </Text>
        <Pressable
          onPress={handleSignOut}
          style={({ pressed }) => [
            styles.button,
            {
              borderColor: colors.border,
              backgroundColor: colors.surface,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Text style={[styles.buttonLabel, { color: colors.text }]}>
            Sign out
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.lg,
  },
  emoji: {
    fontSize: 48,
    marginBottom: Spacing.md,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 15,
    marginTop: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  button: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: 12,
    paddingHorizontal: Spacing.xl,
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: "600",
  },
});
