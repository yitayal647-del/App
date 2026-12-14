import React, { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ClerkLoaded, ClerkProvider } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { MediaPreferencesProvider } from '@/contexts/MediaPreferencesContext';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { setBaseUrl } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';

// Prevent the splash screen from auto-hiding before asset loading is complete.
void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();
const apiDomain = process.env.EXPO_PUBLIC_DOMAIN;
if (apiDomain) setBaseUrl(`https://${apiDomain}`);
const AUTH_CONFIG_TIMEOUT_MS = 5000;

type ClerkConfig = { publishableKey: string; proxyUrl?: string };

async function loadClerkConfig(): Promise<ClerkConfig> {
  const explicitKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
  const fallbackKey = explicitKey.startsWith("pk_") ? explicitKey : undefined;
  const explicitProxy = process.env.EXPO_PUBLIC_CLERK_PROXY_URL || undefined;
  if (!apiDomain) {
    if (!fallbackKey) throw new Error("The app has no API domain or Clerk key configured.");
    return { publishableKey: fallbackKey, proxyUrl: explicitProxy };
  }

  const host = apiDomain.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const proxyUrl =
    explicitProxy ??
    (host.endsWith(".replit.app") ? `https://${host}/api/__clerk` : undefined);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AUTH_CONFIG_TIMEOUT_MS);

  try {
    const response = await fetch(`https://${host}/api/auth/config`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error("The API could not provide its Clerk configuration.");
    }

    const config = (await response.json()) as { publishableKey?: unknown };
    if (
      typeof config.publishableKey !== "string" ||
      !config.publishableKey.startsWith("pk_")
    ) {
      throw new Error("The API returned an invalid Clerk configuration.");
    }

    return { publishableKey: config.publishableKey, proxyUrl };
  } catch (error) {
    if (!fallbackKey) throw error;
    console.warn("Using the configured Clerk key fallback.", error);
    return { publishableKey: fallbackKey, proxyUrl };
  } finally {
    clearTimeout(timeout);
  }
}

function RootLayoutNav() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerBackTitle: 'Back',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="comments/[videoId]" options={{ presentation: 'modal' }} />
      <Stack.Screen name="creator/[username]" />
      <Stack.Screen name="video/[videoId]" />
      <Stack.Screen name="api/share/[videoId]" />
      <Stack.Screen name="people/[username]/[list]" />
      <Stack.Screen name="messages/[conversationId]" />
      <Stack.Screen name="favorites" />
      <Stack.Screen name="report/[userId]" options={{ presentation: 'modal' }} />
      <Stack.Screen name="profile/edit" />
      <Stack.Screen name="settings" />
    </Stack>
  );
}

export default function RootLayout() {
  const [clerkConfig, setClerkConfig] = useState<ClerkConfig | null>(null);
  const [authConfigError, setAuthConfigError] = useState("");
  const [configAttempt, setConfigAttempt] = useState(0);
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if ((fontsLoaded || fontError) && (clerkConfig || authConfigError)) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError, clerkConfig, authConfigError]);

  useEffect(() => {
    let active = true;
    setClerkConfig(null);
    setAuthConfigError("");
    void loadClerkConfig()
      .then((config) => {
        if (active) setClerkConfig(config);
      })
      .catch((error: unknown) => {
        if (active) {
          setAuthConfigError(
            error instanceof Error
              ? error.message
              : "Authentication configuration could not be loaded.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [configAttempt]);

  if (!fontsLoaded && !fontError) return null;
  if (!clerkConfig && !authConfigError) {
    return (
      <SafeAreaProvider>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#080808', padding: 24 }}>
          <ActivityIndicator color="#D8B56A" />
          <Text style={{ color: '#F6F1E7', fontFamily: 'Inter_500Medium', textAlign: 'center', marginTop: 14 }}>
            Connecting securely…
          </Text>
        </View>
      </SafeAreaProvider>
    );
  }
  if (!clerkConfig) {
    return (
      <SafeAreaProvider>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#080808', padding: 24 }}>
          <Text style={{ color: '#F6F1E7', fontFamily: 'Inter_600SemiBold', textAlign: 'center' }}>
            Sign-in configuration could not be loaded.
          </Text>
          <Text style={{ color: '#B8B5AB', fontFamily: 'Inter_400Regular', textAlign: 'center', marginTop: 8 }}>
            {authConfigError}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setConfigAttempt((attempt) => attempt + 1)}
            style={{ paddingHorizontal: 22, paddingVertical: 13, marginTop: 20, borderRadius: 12, backgroundColor: '#D8B56A' }}
          >
            <Text style={{ color: '#17130A', fontFamily: 'Inter_600SemiBold' }}>Try again</Text>
          </Pressable>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <ClerkProvider
            publishableKey={clerkConfig.publishableKey}
            tokenCache={tokenCache}
            proxyUrl={clerkConfig.proxyUrl}
          >
            <ClerkLoaded>
              <MediaPreferencesProvider>
                <GestureHandlerRootView style={{ flex: 1 }}>
                  <KeyboardProvider>
                    <RootLayoutNav />
                  </KeyboardProvider>
                </GestureHandlerRootView>
              </MediaPreferencesProvider>
            </ClerkLoaded>
          </ClerkProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
