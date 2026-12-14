import { useEffect, useRef } from 'react';
import { SplashScreen, Stack, useRouter, useSegments } from 'expo-router';
import { View, ActivityIndicator, Platform } from 'react-native';

import { useAuth } from '@/hooks/useAuth';
import { AuthProvider, TeacherPreferencesProvider } from '@/providers';
import { LanguageProvider } from '@/i18n';
import { notificationService } from '@/services/notifications/notification.service';
import { theme } from '@/theme';

if (Platform.OS !== 'web') {
  void SplashScreen.preventAutoHideAsync().catch(() => {});
}

function RootNavigator() {
  const { user, studentSession, profile, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const askedForNotifications = useRef(false);
  const inAuthGroup = segments[0] === '(auth)';
  const inPasswordRecovery = inAuthGroup &&
    (segments[1] === 'reset-password' || segments[1] === 'forgot-password');
  const role = studentSession ? 'student' : profile?.role ??
    (user ? (user.user_metadata?.role === 'student' ? 'student' : 'teacher') : undefined);
  const destination = role === 'student' ? '(student)' : role ? '(teacher)' : '(auth)';
  const onDestination = segments[0] === destination;

  useEffect(() => {
    if (isLoading) return;
    if (!onDestination && !inPasswordRecovery) {
      const href = destination === '(auth)' ? '/(auth)/login' : `/${destination}` as const;
      router.replace(href);
      return;
    }
    if (Platform.OS !== 'web') {
      void SplashScreen.hideAsync().catch(() => {});
      if (!inPasswordRecovery && destination !== '(auth)' && !askedForNotifications.current) {
        askedForNotifications.current = true;
        void notificationService.requestPermissions();
      }
    }
  }, [destination, inPasswordRecovery, isLoading, onDestination, router]);

  // Senior Pattern: Listen for notification click responses and cold-start launches
  useEffect(() => {
    notificationService.init();
    const cleanup = notificationService.setupResponseListener((route) => {
      router.push(route as any);
    });

    return () => {
      cleanup();
    };
  }, [router]);

  // Show a splash/loading state while we check for an existing session.
  // This prevents flashing the auth screen for logged-in users.
  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.background.screen,
        }}
      >
        <ActivityIndicator size="large" color={theme.colors.primary.main} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(teacher)" />
      <Stack.Screen name="(student)" />
    </Stack>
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
