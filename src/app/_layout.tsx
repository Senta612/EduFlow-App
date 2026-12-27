import { useEffect, useRef } from 'react';
import { SplashScreen, Stack, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { View, ActivityIndicator, Platform, StyleSheet } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/hooks/useAuth';
import { AuthProvider, TeacherPreferencesProvider } from '@/providers';
import { LanguageProvider } from '@/i18n';
import { notificationService } from '@/services/notifications/notification.service';
import { theme } from '@/theme';

if (Platform.OS !== 'web') {
  void SplashScreen.preventAutoHideAsync().catch(() => { });
}

function RootNavigator() {
  const { user, studentSession, profile, isLoading, startupError, retryStartup } = useAuth();
  const segments = useSegments(); 
  const router = useRouter();
  const navigationReady = Boolean(useRootNavigationState()?.key);
  const askedForNotifications = useRef(false);
  const inAuthGroup = segments[0] === '(auth)';
  const inPasswordRecovery = inAuthGroup &&
    (segments[1] === 'reset-password' || segments[1] === 'forgot-password');
  const role = studentSession ? 'student' : profile?.role ??
    (user ? (user.user_metadata?.role === 'student' ? 'student' : 'teacher') : undefined);
  const destination = role === 'student' ? '(student)' : role ? '(teacher)' : '(auth)';
  const routeReady = navigationReady && (segments[0] === destination || inPasswordRecovery);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    // Hand off to the in-app loading screen when startup takes longer.
    const timer = setTimeout(() => void SplashScreen.hideAsync().catch(() => { }), 800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isLoading || startupError || !routeReady) return;
    if (Platform.OS !== 'web') {
      void SplashScreen.hideAsync().catch(() => { });
      if (!inPasswordRecovery && destination !== '(auth)' && !askedForNotifications.current) {
        askedForNotifications.current = true;
        void notificationService.requestPermissions();
      }
    }
  }, [destination, inPasswordRecovery, isLoading, routeReady, startupError]);

  // Senior Pattern: Listen for notification click responses and cold-start launches
  useEffect(() => {
    if (!navigationReady || isLoading || startupError) return;
    notificationService.init();
    const cleanup = notificationService.setupResponseListener((route) => {
      router.push(route as any);
    });

    return () => {
      cleanup();
    };
  }, [isLoading, navigationReady, router, startupError]);

  // Show a splash/loading state while we check for an existing session.
  // This prevents flashing the auth screen for logged-in users.
  if (startupError || isLoading) {
    return <StartupScreen onRetry={startupError ? retryStartup : undefined} />;
  }

  return (
    <View style={styles.root}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={destination === '(auth)' || inPasswordRecovery}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={destination === '(teacher)'}>
          <Stack.Screen name="(teacher)" />
        </Stack.Protected>
        <Stack.Protected guard={destination === '(student)'}>
          <Stack.Screen name="(student)" />
        </Stack.Protected>
      </Stack>
    </View>
  );
}

function StartupScreen({ onRetry }: { onRetry?: () => void }) {
  return (
    <View style={styles.startup}>
      {onRetry ? (
        <>
          <Text variant="heading" style={styles.center}>Couldn't restore your session</Text>
          <Text style={styles.center}>Check your connection and try again.</Text>
          <Button title="Try again" onPress={onRetry} />
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={theme.colors.primary.main} />
          <Text style={styles.center}>Opening EduFlow… App</Text>
        </>
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <TeacherPreferencesProvider>
          <RootNavigator />
        </TeacherPreferencesProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  startup: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
    backgroundColor: theme.colors.background.screen,
  },
  center: {
    textAlign: 'center',
  },
});
