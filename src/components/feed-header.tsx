import { FontAwesome } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Radius, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

type Props = {
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  onSignOut: () => void;
};

export function FeedHeader({
  displayName,
  email,
  photoURL,
  onSignOut,
}: Props) {
  const colors = useTheme();

  const name = displayName ?? email ?? "there";
  const initial = name.trim().charAt(0).toUpperCase() || "?";

  return (
    <View style={[styles.header, { borderBottomColor: colors.border }]}>
      {photoURL ? (
        <Image source={{ uri: photoURL }} style={styles.avatar} />
      ) : (
        <View
          style={[
            styles.avatar,
            styles.avatarFallback,
            { backgroundColor: colors.primary },
          ]}
        >
          <Text style={[styles.initial, { color: colors.onPrimary }]}>
            {initial}
          </Text>
        </View>
      )}

      <View style={styles.identity}>
        <Text style={[styles.greeting, { color: colors.textSecondary }]}>
          Welcome back
        </Text>
        <Text
          style={[styles.name, { color: colors.text }]}
          numberOfLines={1}
        >
          {name}
        </Text>
      </View>

      <Pressable
        onPress={onSignOut}
        hitSlop={Spacing.sm}
        accessibilityLabel="Sign out"
        style={({ pressed }) => [
          styles.signOut,
          {
            borderColor: colors.border,
            backgroundColor: colors.surface,
            opacity: pressed ? 0.6 : 1,
          },
        ]}
      >
        <FontAwesome name="sign-out" size={18} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
  },
  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  initial: {
    fontSize: 18,
    fontWeight: "700",
  },
  identity: {
    flex: 1,
  },
  greeting: {
    fontSize: 12,
  },
  name: {
    fontSize: 17,
    fontWeight: "700",
  },
  signOut: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: Radius.full,
  },
});
