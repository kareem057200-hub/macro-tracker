import React, { useEffect } from 'react';
import { reloadAppAsync } from 'expo';
import { Alert } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { ClerkProvider, useAuth } from '@clerk/expo';
import { StartupGate } from '@/components/StartupGate';
import { startupMark } from '@/lib/startup-metrics';
import { tokenCache } from '@clerk/expo/token-cache';
import Constants from 'expo-constants';
import { WelcomeIntro } from '@/components/WelcomeIntro';
import { MacroProvider } from '@/context/MacroContext';
import { FavoritesProvider } from '@/context/FavoritesContext';
import { SubscriptionProvider } from '@/lib/subscriptions';
import { setAuthTokenGetter, setBaseUrl } from '@workspace/api-client-react';

// Prevent the splash screen from auto-hiding before asset loading is complete.
void SplashScreen.preventAutoHideAsync().catch(() => {});

if (process.env.EXPO_PUBLIC_DOMAIN) {
  setBaseUrl(`https://${process.env.EXPO_PUBLIC_DOMAIN}`);
}

const queryClient = new QueryClient();
const clerkPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? '';
const clerkProxyUrl = process.env.EXPO_PUBLIC_CLERK_PROXY_URL ||
  Constants.expoConfig?.extra?.replitClerkProxyUrl || undefined;

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerBackTitle: 'Back' }}>
      <Stack.Screen name="(auth)/sign-in" options={{ headerShown: false }} />
      <Stack.Screen name="(auth)/sign-up" options={{ headerShown: false }} />
      <Stack.Screen name="(auth)/forgot-password" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="profile-setup" options={{ headerShown: false }} />
      <Stack.Screen name="scan" options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="manual-food" options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="quick-food" options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="workouts" options={{ headerShown: false }} />
      <Stack.Screen name="recipes" options={{ headerShown: false }} />
      <Stack.Screen name="workout-session" options={{ headerShown: false }} />
      <Stack.Screen name="body-progress" options={{ headerShown: false }} />
      <Stack.Screen name="repeat-meal" options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="subscription" options={{ headerShown: false }} />
    </Stack>
  );
}

function AuthenticatedApp() {
  const { getToken, isSignedIn, userId } = useAuth();

  useEffect(() => {
    setAuthTokenGetter(isSignedIn ? () => getToken() : null);
    return () => setAuthTokenGetter(null);
  }, [getToken, isSignedIn]);

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <MacroProvider key={userId ?? 'guest'} userId={isSignedIn ? userId ?? null : null}>
            <FavoritesProvider userId={isSignedIn ? userId ?? null : null}>
              <GestureHandlerRootView>
                <KeyboardProvider>
                  <SubscriptionProvider>
                    <RootLayoutNav />
                    <WelcomeIntro />
                  </SubscriptionProvider>
                </KeyboardProvider>
              </GestureHandlerRootView>
            </FavoritesProvider>
          </MacroProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    startupMark('shell');
    // Paint a useful shell immediately; bundled fonts load independently of auth.
    void SplashScreen.hideAsync().catch(() => {});
  }, []);
  useEffect(() => {
    if (fontsLoaded || fontError) {
      startupMark('fonts');
    }
  }, [fontsLoaded, fontError]);

  return (
    <ErrorBoundary>
    <ClerkProvider
      publishableKey={clerkPublishableKey}
      tokenCache={tokenCache}
      proxyUrl={clerkProxyUrl}
    >
      <StartupGate onRetry={() => {
        // Clerk's singleton can remain degraded after a Provider remount.
        // Reload only the still-gated app; no private store is mounted here.
        void reloadAppAsync().catch(() => Alert.alert('تعذر إعادة الفتح', 'أغلق التطبيق وافتحه مجددًا بعد التحقق من الاتصال.'));
      }}>
        <AuthenticatedApp />
      </StartupGate>
    </ClerkProvider>
    </ErrorBoundary>
  );
}
