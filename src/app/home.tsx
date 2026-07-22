import { router } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { FeedHeader } from "@/components/feed-header";
import { ProductCard } from "@/components/product-card";
import { Spacing } from "@/constants/theme";
import { useFeed } from "@/hooks/use-feed";
import { useTheme } from "@/hooks/use-theme";
import type { FeedItem } from "@/lib/api";
import { signOut } from "@/lib/auth";
import { auth } from "@/lib/firebase";

export default function HomeScreen() {
  const colors = useTheme();
  const user = auth.currentUser;
  const {
    items,
    error,
    loading,
    refreshing,
    hasMore,
    loadMore,
    refresh,
    recordClick,
  } = useFeed();

  const openProduct = (product: FeedItem) => {
    recordClick(product.id);
    router.push({ pathname: "/product/[id]", params: { id: product.id } });
  };

  const handleSignOut = async () => {
    await signOut();
    router.replace("/");
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
      edges={["top", "left", "right"]}
    >
      <FeedHeader
        displayName={user?.displayName ?? null}
        email={user?.email ?? user?.phoneNumber ?? null}
        photoURL={user?.photoURL ?? null}
        onSignOut={handleSignOut}
      />

      {loading && items.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={items}
          numColumns={2}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          columnWrapperStyle={styles.row}
          renderItem={({ item }) => (
            <ProductCard product={item} onPress={() => openProduct(item)} />
          )}
          onEndReached={loadMore}
          onEndReachedThreshold={0.6}
          initialNumToRender={10}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={colors.primary}
            />
          }
          ListHeaderComponent={
            error ? (
              <Text style={[styles.error, { color: colors.error }]}>
                {error}
              </Text>
            ) : null
          }
          ListFooterComponent={
            <View style={styles.footer}>
              {hasMore ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Text
                  style={[styles.footerText, { color: colors.textSecondary }]}
                >
                  You&apos;ve seen everything. Pull down to start over.
                </Text>
              )}
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    padding: Spacing.md,
    gap: Spacing.md,
  },
  row: {
    gap: Spacing.md,
  },
  error: {
    fontSize: 14,
    marginBottom: Spacing.md,
    textAlign: "center",
  },
  footer: {
    paddingVertical: Spacing.lg,
    alignItems: "center",
  },
  footerText: {
    fontSize: 14,
  },
});
