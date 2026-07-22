import { useLinkingURL } from "expo-linking";
import {
  DarkTheme,
  DefaultTheme,
  router,
  Stack,
  ThemeProvider,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import { onAuthStateChanged } from "firebase/auth";
import { useEffect } from "react";
import { Alert } from "react-native";

import { useColorScheme } from "@/hooks/use-color-scheme";
import { completeMagicLink } from "@/lib/auth";
import { auth } from "@/lib/firebase";

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const url = useLinkingURL();

  useEffect(
    () =>
      onAuthStateChanged(auth, (user) => {
        if (user) router.replace("/home");
      }),
    [],
  );

  useEffect(() => {
    if (!url) return;
    completeMagicLink(url).catch((e) => {
      Alert.alert(
        "Sign-in failed",
        e instanceof Error ? e.message : "Could not finish sign-in.",
      );
    });
  }, [url]);

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="telegram" options={{ title: "Telegram login" }} />
        <Stack.Screen name="home" options={{ headerShown: false }} />
        <Stack.Screen name="product/[id]" options={{ title: "Product" }} />
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
