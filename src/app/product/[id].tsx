import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";

import { Radius, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { fetchProduct, type Product } from "@/lib/api";

export default function ProductScreen() {
  const colors = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetchProduct(Number(id))
      .then((p) => {
        if (active) setProduct(p);
      })
      .catch((e: unknown) => {
        if (active) {
          setError(e instanceof Error ? e.message : "Could not load product.");
        }
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (error) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.error }}>{error}</Text>
      </View>
    );
  }

  if (!product) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <Image
        source={{ uri: product.thumbnail ?? undefined }}
        style={[styles.image, { backgroundColor: colors.surface }]}
        contentFit="contain"
        transition={150}
      />

      <Text style={[styles.title, { color: colors.text }]}>{product.title}</Text>
      <Text style={[styles.meta, { color: colors.textSecondary }]}>
        {product.category}
        {product.brand ? ` · ${product.brand}` : ""} · ★ {product.rating.toFixed(2)}
      </Text>

      <Text style={[styles.price, { color: colors.text }]}>
        ${product.price.toFixed(2)}
      </Text>

      {product.description && (
        <Text style={[styles.description, { color: colors.textSecondary }]}>
          {product.description}
        </Text>
      )}

      <View style={styles.tags}>
        {product.tags.map((tag) => (
          <Text
            key={tag}
            style={[
              styles.tag,
              {
                color: colors.textSecondary,
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            {tag}
          </Text>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    padding: Spacing.lg,
  },
  image: {
    width: "100%",
    height: 260,
    borderRadius: Radius.md,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    marginTop: Spacing.lg,
  },
  meta: {
    fontSize: 14,
    marginTop: Spacing.xs,
  },
  price: {
    fontSize: 22,
    fontWeight: "700",
    marginTop: Spacing.md,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: Spacing.md,
  },
  tags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  tag: {
    fontSize: 13,
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingVertical: 4,
    paddingHorizontal: Spacing.md,
  },
});
