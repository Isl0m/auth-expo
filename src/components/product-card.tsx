import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Radius, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { FeedItem } from "@/lib/api";

type Props = {
  product: FeedItem;
  onPress: () => void;
};

const humanize = (value: string) => value.replaceAll("-", " ");

export function ProductCard({ product, onPress }: Props) {
  const colors = useTheme();

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <View style={[styles.imageWrap, { backgroundColor: colors.background }]}>
        <Image
          source={{ uri: product.thumbnail ?? undefined }}
          style={styles.image}
          contentFit="contain"
          transition={150}
        />
      </View>

      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {product.title}
        </Text>

        <Text
          style={[styles.meta, { color: colors.textSecondary }]}
          numberOfLines={1}
        >
          {humanize(product.category)}
          {product.brand ? ` · ${product.brand}` : ""}
        </Text>

        <View style={styles.footer}>
          <Text
            style={[styles.price, { color: colors.text }]}
            numberOfLines={1}
          >
            ${product.price.toFixed(2)}
          </Text>
          <Text style={[styles.rating, { color: colors.textSecondary }]}>
            ★ {product.rating.toFixed(1)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radius.md,
    overflow: "hidden",
  },
  imageWrap: {
    width: "100%",
    aspectRatio: 1,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  body: {
    padding: Spacing.sm,
  },
  title: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 18,
    minHeight: 36,
  },
  meta: {
    fontSize: 12,
    textTransform: "capitalize",
    marginTop: Spacing.xs,
  },
  footer: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  price: {
    fontSize: 15,
    fontWeight: "700",
    flexShrink: 1,
  },
  rating: {
    fontSize: 12,
  },
});
