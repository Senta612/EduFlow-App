import { Feather } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/Text';
import { theme } from '@/theme';

interface PasswordRecoveryLayoutProps {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  description: string;
  success?: boolean;
  children: ReactNode;
}

export function PasswordRecoveryLayout({
  icon, title, description, success = false, children,
}: PasswordRecoveryLayoutProps) {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.panel}>
          <View style={styles.header}>
            <View style={[styles.icon, success && styles.successIcon]} accessible={false}>
              <Feather
                name={icon}
                size={26}
                color={success ? '#166534' : theme.colors.primary.dark}
                accessible={false}
              />
            </View>
            <Text variant="title" accessibilityRole="header" accessibilityLiveRegion="polite">
              {title}
            </Text>
            <Text variant="body" style={styles.description}>{description}</Text>
          </View>
          <View style={styles.actions}>{children}</View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.background.screen,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
  },
  panel: {
    width: '100%',
    maxWidth: 440,
    padding: theme.spacing.lg,
    gap: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.border.main,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.background.paper,
  },
  header: { gap: theme.spacing.sm },
  icon: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radii.lg,
    marginBottom: theme.spacing.xs,
    backgroundColor: theme.colors.primary.bg,
  },
  successIcon: { backgroundColor: theme.colors.semantic.success.bg },
  description: { color: theme.colors.text.secondary },
  actions: { gap: theme.spacing.md },
});
