import { FontAwesome } from "@expo/vector-icons";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";

import { Radius, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

type Props = {
  label: string;
  onPress: () => void;
  icon?: keyof typeof FontAwesome.glyphMap;
  loading?: boolean;
  disabled?: boolean;
};

export function AuthButton({ label, onPress, icon, loading, disabled }: Props) {
  const colors = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed || disabled ? 0.6 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <>
          {icon && (
            <FontAwesome
              name={icon}
              size={20}
              color={colors.text}
              style={styles.icon}
            />
          )}
          <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: 14,
    paddingHorizontal: Spacing.md,
  },
  icon: {
    width: 24,
    textAlign: "center",
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
  },
});
