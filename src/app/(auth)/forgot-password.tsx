import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Keyboard } from 'react-native';

import { PasswordRecoveryLayout } from '@/components/common/PasswordRecoveryLayout';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/hooks/useAuth';
import { sendPasswordResetLink } from '@/services/password-recovery.service';
import { theme } from '@/theme';
import { forgotPasswordSchema, type ForgotPasswordFormData } from '@/types/auth';

export default function ForgotPasswordScreen() {
  const { user, studentSession } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{ email: string; resent: boolean } | null>(null);
  const [isSending, setIsSending] = useState(false);
  const submitting = useRef(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const submit = handleSubmit(async ({ email }) => {
    if (submitting.current) return;
    submitting.current = true;
    setIsSending(true);
    setSubmitError(null);

    try {
      const error = await sendPasswordResetLink(email);
      if (error) {
        setSubmitError(error);
        return;
      }
      Keyboard.dismiss();
      setConfirmation({ email, resent: Boolean(confirmation) });
    } finally {
      submitting.current = false;
      setIsSending(false);
    }
  });

  const description = confirmation
    ? `If an EduFlow account matches ${confirmation.email}, a reset link will arrive shortly. Check spam if you don’t see it, and open the newest link.`
    : 'Enter the email you use to sign in. We’ll send you a link to choose a new password.';

  return (
    <PasswordRecoveryLayout
      icon={confirmation ? 'mail' : 'key'}
      title={confirmation ? 'Check your email' : 'Forgot your password?'}
      description={description}
    >
      {!confirmation && (
        <Controller
          control={control}
          name="email"
          render={({ field }) => (
            <Input
              ref={field.ref}
              label="Email address"
              accessibilityLabel="Email address"
              accessibilityHint={errors.email?.message}
              placeholder="you@example.com"
              value={field.value}
              onChangeText={(email) => {
                field.onChange(email);
                setSubmitError(null);
              }}
              onBlur={field.onBlur}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              returnKeyType="send"
              onSubmitEditing={submit}
              editable={!isSending}
              error={errors.email?.message}
            />
          )}
        />
      )}
      {confirmation?.resent && !submitError && !isSending && (
        <Text variant="label" accessibilityLiveRegion="polite">A new link was requested.</Text>
      )}
      {submitError && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: theme.colors.semantic.danger.main }}>
          {submitError}
        </Text>
      )}

      <Button
        title={confirmation ? 'Send another link' : 'Send reset link'}
        accessibilityRole="button"
        accessibilityLabel={isSending ? 'Sending reset link' : undefined}
        accessibilityState={{ busy: isSending, disabled: isSending }}
        loading={isSending}
        fullWidth
        size="lg"
        onPress={submit}
      />
      {confirmation && (
        <Button
          title="Use a different email"
          accessibilityRole="button"
          variant="outline"
          disabled={isSending}
          fullWidth
          onPress={() => {
            setSubmitError(null);
            setConfirmation(null);
          }}
        />
      )}
      <Button
        title={user || studentSession ? 'Back to EduFlow' : 'Back to sign in'}
        accessibilityRole="button"
        variant="ghost"
        disabled={isSending}
        fullWidth
        onPress={() => router.replace('/(auth)/login')}
      />
    </PasswordRecoveryLayout>
  );
}
