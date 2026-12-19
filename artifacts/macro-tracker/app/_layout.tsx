import React, { useEffect } from 'react';
import { reloadAppAsync } from 'expo';
import { Alert, AppState, Platform, Text, View, useColorScheme } from 'react-native';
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
import {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  IBMPlexSansArabic_700Bold,
} from '@expo-google-fonts/ibm-plex-sans-arabic';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import * as Notifications from 'expo-notifications';
import { ClerkProvider, useAuth } from '@clerk/expo';
import { StartupGate, useStartupOfflineIdentity } from '@/components/StartupGate';
import { startupMark } from '@/lib/startup-metrics';
import { tokenCache } from '@clerk/expo/token-cache';
import Constants from 'expo-constants';
import { WelcomeIntro } from '@/components/WelcomeIntro';
import { MacroProvider } from '@/context/MacroContext';
import { FavoritesProvider } from '@/context/FavoritesContext';
import { SubscriptionProvider } from '@/lib/subscriptions';
import { setAuthTokenGetter, setBaseUrl, setRequestLanguageGetter } from '@workspace/api-client-react';
import { LanguageProvider, getCurrentLanguage, translate, useI18n, useUiLanguage, tx, logicalStyle } from '@/lib/i18n';
import { resolveClerkProxyUrl } from '@/lib/clerk-proxy-url';
import { AppUpdateProvider } from '@/lib/app-updates';
import { ThemeProvider, useThemePreference } from '@/context/ThemeContext';
import { StepActivityProvider } from '@/components/StepActivity';
import { useColors } from '@/hooks/useColors';

// Prevent the splash screen from auto-hiding before asset loading is complete.
void SplashScreen.preventAutoHideAsync().catch(() => {});

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const notificationKind = notification.request.content.data?.kind;
      const isPersonalReminder = notificationKind === 'personal_reminder';
      const isWorkoutRestAlert = notificationKind === 'workout_rest';
      // The active workout timer already vibrates at the deadline; suppress its
      // notification banner while foregrounded to avoid a duplicate alert.
      const shouldPresent = isPersonalReminder || (isWorkoutRestAlert && AppState.currentState !== 'active');
      return {
        shouldShowBanner: shouldPresent,
        shouldShowList: shouldPresent,
        shouldPlaySound: shouldPresent,
        shouldSetBadge: false,
      };
    },
  });
}

if (
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  window.location?.origin?.startsWith('https://')
) {
  setBaseUrl(window.location.origin);
} else if (process.env.EXPO_PUBLIC_DOMAIN) {
  setBaseUrl(`https://${process.env.EXPO_PUBLIC_DOMAIN}`);
}

// Reads the live module-level language, so switching never needs re-registration.
setRequestLanguageGetter(getCurrentLanguage);

const queryClient = new QueryClient();
const clerkPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? '';
const clerkProxyUrl = resolveClerkProxyUrl(
  Platform.OS === 'web' ? 'web' : 'native',
  process.env.EXPO_PUBLIC_CLERK_PROXY_URL,
  Constants.expoConfig?.extra?.replitClerkProxyUrl,
);

function RootLayoutNav() {
  const { t } = useI18n();
  const colors = useColors();
  const { colorMode } = useThemePreference();
  const systemScheme = useColorScheme();
  const isDark = colorMode === 'dark' || (colorMode === 'system' && systemScheme === 'dark');

  useEffect(() => {
    if (Platform.OS === 'android') {
      void SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
    }
  }, [colors.background]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{
        headerBackTitle: t('common.back'),
        animation: 'default',
        contentStyle: { backgroundColor: colors.background },
      }}>
        <Stack.Screen name="(auth)/sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/sign-up" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/forgot-password" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="oauth-native-callback" options={{ headerShown: false }} />
        <Stack.Screen name="profile-setup" options={{ headerShown: false }} />
        <Stack.Screen name="scan" options={{ headerShown: false, presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="manual-food" options={{ headerShown: false, presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="quick-food" options={{ headerShown: false, presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="workouts" options={{ headerShown: false }} />
        <Stack.Screen name="recipes" options={{ headerShown: false }} />
        <Stack.Screen name="workout-session" options={{ headerShown: false }} />
        <Stack.Screen name="body-progress" options={{ headerShown: false }} />
        <Stack.Screen name="repeat-meal" options={{ headerShown: false, presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="subscription" options={{ headerShown: false }} />
        <Stack.Screen name="guide" options={{ headerShown: false }} />
        <Stack.Screen name="reminders" options={{ headerShown: false }} />
        <Stack.Screen name="nutrition-tips" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

function AuthenticatedApp() {
  const { getToken, isSignedIn, userId } = useAuth();
  useUiLanguage();
  const colors = useColors();
  const offlineIdentity = useStartupOfflineIdentity();
  const offlineMode = offlineIdentity !== null;
  const storeUserId = offlineIdentity?.kind === 'account'
    ? offlineIdentity.userId
    : isSignedIn ? userId ?? null : null;

  useEffect(() => {
    setAuthTokenGetter(!offlineMode && isSignedIn ? () => getToken() : null);
    return () => setAuthTokenGetter(null);
  }, [getToken, isSignedIn, offlineMode]);

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <MacroProvider key={`${storeUserId ?? 'guest'}:${offlineMode ? 'offline' : 'online'}`} userId={storeUserId} offlineMode={offlineMode}>
            <FavoritesProvider userId={storeUserId} offlineMode={offlineMode}>
              <StepActivityProvider>
                <GestureHandlerRootView>
                  <KeyboardProvider>
                    <SubscriptionProvider>
                      {offlineMode ? <View testID="offline-mode-banner" style={logicalStyle({
                        paddingHorizontal: 16, paddingVertical: 9, backgroundColor: colors.secondary,
                      })}>
                        <Text style={logicalStyle({ color: colors.secondaryForeground, textAlign: 'center', fontSize: 12 })}>
                          {tx('وضع عدم الاتصال: سجلات هذا الجهاز متاحة. ستتوقف المزامنة والخدمات المتصلة حتى يعود الإنترنت.')}
                        </Text>
                      </View> : null}
                      <RootLayoutNav />
                      <WelcomeIntro />
                    </SubscriptionProvider>
                  </KeyboardProvider>
                </GestureHandlerRootView>
              </StepActivityProvider>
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
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    IBMPlexSansArabic_700Bold,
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
    <LanguageProvider>
    <ThemeProvider>
    <AppUpdateProvider>
    <ClerkProvider
      publishableKey={clerkPublishableKey}
      tokenCache={tokenCache}
      proxyUrl={clerkProxyUrl}
    >
      <StartupGate onRetry={() => {
        // Clerk's singleton can remain degraded after a Provider remount.
        // Reload only the still-gated app; no private store is mounted here.
        void reloadAppAsync().catch(() => Alert.alert(translate('root.reopenFailedTitle'), translate('root.reopenFailedBody')));
      }}>
        <AuthenticatedApp />
      </StartupGate>
    </ClerkProvider>
    </AppUpdateProvider>
    </ThemeProvider>
    </LanguageProvider>
    </ErrorBoundary>
  );
}
