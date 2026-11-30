import { Feather } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, Keyboard, Platform, Pressable, StyleSheet, type TextInput } from 'react-native';

import { PasswordRecoveryLayout } from '@/components/common/PasswordRecoveryLayout';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/hooks/useAuth';
import {
  parsePasswordRecoveryLink,
  takeNativePasswordRecoveryLink,
  type PasswordRecoveryLink,
} from '@/services/password-recovery-link';
import {
  getPasswordResetRedirectUrl,
  verifyPasswordRecovery,
  type RecoveryVerification,
} from '@/services/password-recovery.service';
import { theme } from '@/theme';
import { resetPasswordSchema, type ResetPasswordFormData } from '@/types/auth';

type ScreenStatus = RecoveryVerification | { kind: 'checking' | 'missing' | 'updated' };

const LINK_FAILURE = {
  missing: {
    title: 'Open your reset link',
    description: 'Open the link from your EduFlow email to choose a new password.',
  },
  expired: {
    title: 'This link has expired',
    description: 'Request a new link and use the most recent email to reset your password.',
  },
  invalid: {
    title: 'This link can’t be used',
    description: 'The link may be incomplete or already used. Request a new one to continue.',
  },
};

function readRecoveryLink(attempt: string | undefined): PasswordRecoveryLink {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return takeNativePasswordRecoveryLink(attempt);
  }

  const link = parsePasswordRecoveryLink(window.location.href, getPasswordResetRedirectUrl());
  if (link && link.kind !== 'missing') {
    // Keep credentials out of browser history once this screen has read them.
    window.history.replaceState(window.history.state, '', window.location.pathname);
    router.setParams({ '#': undefined });
  }
  return link ?? { kind: 'missing' };
}

export default function ResetPasswordScreen() {
  const { attempt } = useLocalSearchParams<{ attempt?: string }>();
  return <ResetPasswordAttempt key={attempt} attempt={attempt} />;
}

function ResetPasswordAttempt({ attempt }: { attempt?: string }) {
  const { user, studentSession } = useAuth();
  const [status, setStatus] = useState<ScreenStatus>({ kind: 'checking' });
  const [retry, setRetry] = useState(0);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);
  const confirmPasswordInput = useRef<TextInput>(null);
  const verification = useRef<{
    link: PasswordRecoveryLink;
    request?: Promise<RecoveryVerification>;
  } | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  useEffect(() => {
    const current = verification.current ??= { link: readRecoveryLink(attempt) };
    if (current.link.kind !== 'recovery') {
      setStatus({ kind: current.link.kind });
      return;
    }

    let active = true;
    const request = current.request ??= verifyPasswordRecovery(current.link.tokens);
    void request.then((result) => {
      if (active) {
        if (result.kind !== 'retry') verification.current = null;
        setStatus(result);
      }
    });

    return () => { active = false; };
  }, [attempt, retry]);

  const submit = handleSubmit(async ({ password }) => {
    if (saving.current || status.kind !== 'ready') return;
    saving.current = true;
    setIsSaving(true);
    setUpdateError(null);

    try {
      const result = await status.updatePassword(password);
      if (result.kind === 'retry') {
        setUpdateError(result.message);
        return;
      }
      Keyboard.dismiss();
      reset();
      setStatus({ kind: result.kind });
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  });

  const inApp = Boolean(user || studentSession);
  const back = (
    <Button
      title={inApp ? 'Back to EduFlow' : 'Back to sign in'}
      accessibilityRole="button"
      variant="ghost"
      fullWidth
      disabled={isSaving}
      onPress={() => router.replace('/(auth)/login')}
    />
  );

  if (status.kind === 'checking') {
    return (
      <PasswordRecoveryLayout
        icon="shield"
        title="Checking your reset link"
        description="Keep EduFlow open while we verify the link."
      >
        <ActivityIndicator size="large" color={theme.colors.primary.main} />
        {back}
      </PasswordRecoveryLayout>
    );
  }

  if (status.kind === 'updated') {
    return (
      <PasswordRecoveryLayout
        icon="check"
        title="Password updated"
        description={inApp ? 'Use your new password the next time you sign in.' : 'You can now sign in with your new password.'}
        success
      >
        <Button
          title={inApp ? 'Return to EduFlow' : 'Sign in'}
          accessibilityRole="button"
          icon="arrow-right"
          fullWidth
          size="lg"
          onPress={() => router.replace('/(auth)/login')}
        />
      </PasswordRecoveryLayout>
    );
  }

  if (status.kind !== 'ready') {
    const failure = status.kind === 'retry'
      ? { title: 'We couldn’t check your link', description: status.message }
      : LINK_FAILURE[status.kind];

    return (
      <PasswordRecoveryLayout icon="alert-circle" {...failure}>
        {status.kind === 'retry' && (
          <Button
            title="Try again"
            accessibilityRole="button"
            fullWidth
            size="lg"
            onPress={() => {
              if (verification.current) verification.current.request = undefined;
              setStatus({ kind: 'checking' });
              setRetry((count) => count + 1);
            }}
          />
        )}
        <Button
          title="Request a new link"
          accessibilityRole="button"
          variant={status.kind === 'retry' ? 'outline' : 'primary'}
          fullWidth
          size="lg"
          onPress={() => router.replace('/(auth)/forgot-password')}
        />
        {back}
      </PasswordRecoveryLayout>
    );
  }

  return (
    <PasswordRecoveryLayout
      icon="lock"
      title="Choose a new password"
      description={status.email ? `You’re resetting the password for ${status.email}.` : 'Enter and confirm your new password.'}
    >
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <PasswordField
            ref={field.ref}
            label="New password"
            helperText="Use at least 8 characters."
            value={field.value}
            onChangeText={(value) => { field.onChange(value); setUpdateError(null); }}
            onBlur={field.onBlur}
            error={errors.password?.message}
            editable={!isSaving}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => confirmPasswordInput.current?.focus()}
          />
        )}
      />
      <Controller
        control={control}
        name="confirmPassword"
        render={({ field }) => (
          <PasswordField
            ref={(input) => {
              field.ref(input);
              confirmPasswordInput.current = input;
            }}
            label="Confirm new password"
            value={field.value}
            onChangeText={(value) => { field.onChange(value); setUpdateError(null); }}
            onBlur={field.onBlur}
            error={errors.confirmPassword?.message}
            editable={!isSaving}
            returnKeyType="done"
            onSubmitEditing={submit}
          />
        )}
      />
      {updateError && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
          {updateError}
        </Text>
      )}
      <Button
        title="Update password"
        accessibilityRole="button"
        accessibilityLabel={isSaving ? 'Updating password' : undefined}
        accessibilityState={{ busy: isSaving, disabled: isSaving }}
        fullWidth
        size="lg"
        loading={isSaving}
        onPress={submit}
      />
      {back}
    </PasswordRecoveryLayout>
  );
}

type PasswordFieldProps = Pick<
  React.ComponentProps<typeof Input>,
  'ref' | 'value' | 'onChangeText' | 'onBlur' | 'error' | 'editable' | 'helperText' |
  'returnKeyType' | 'submitBehavior' | 'onSubmitEditing'
> & { label: string };

function PasswordField({ label, ...props }: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <Input
      {...props}
      label={label}
      accessibilityLabel={label}
      accessibilityHint={props.error ?? props.helperText}
      autoComplete="new-password"
      autoCapitalize="none"
      autoCorrect={false}
      spellCheck={false}
      secureTextEntry={!isVisible}
      rightContent={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${isVisible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          disabled={props.editable === false}
          onPress={() => setIsVisible((previous) => !previous)}
          style={styles.visibilityButton}
        >
          <Feather name={isVisible ? 'eye-off' : 'eye'} size={20} color={theme.colors.text.secondary} />
        </Pressable>
      }
    />
  );
}

const styles = StyleSheet.create({
  error: { color: theme.colors.semantic.danger.main },
  visibilityButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
