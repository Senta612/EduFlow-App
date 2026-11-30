import { createClient, isAuthSessionMissingError, type AuthError } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/supabase';
import { classifyAuthError, getFriendlyAuthMessage } from '@/services/auth.service';
import {
  PASSWORD_RESET_PATH,
  PASSWORD_RESET_REDIRECT_URL,
  type RecoveryTokens,
} from '@/services/password-recovery-link';

export function getPasswordResetRedirectUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return new URL(PASSWORD_RESET_PATH, window.location.origin).href;
  }
  return PASSWORD_RESET_REDIRECT_URL;
}

export async function sendPasswordResetLink(email: string): Promise<string | null> {
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: getPasswordResetRedirectUrl(),
    });
    // Use the same confirmation for known and unknown addresses.
    if (!error || error.code === 'user_not_found') return null;

    const kind = classifyAuthError(error);
    if (kind === 'rate_limit') return getFriendlyAuthMessage(kind);
    if (kind === 'network') return 'Check your connection, then try sending the link again.';
  } catch {
    // Keep unexpected provider details out of the UI.
  }
  return 'We couldn’t send a reset link. Please try again.';
}

type PasswordUpdate =
  | { kind: 'updated' | 'expired' }
  | { kind: 'retry'; message: string };

export type RecoveryVerification =
  | { kind: 'ready'; email?: string; updatePassword: (password: string) => Promise<PasswordUpdate> }
  | { kind: 'invalid' | 'expired' }
  | { kind: 'retry'; message: string };

function isExpiredRecovery(error: AuthError): boolean {
  return isAuthSessionMissingError(error) || error.status === 401 ||
    error.code === 'otp_expired' || error.code === 'session_not_found' ||
    error.code === 'session_expired' || error.code === 'refresh_token_not_found' ||
    error.code === 'refresh_token_already_used' || error.code === 'bad_jwt';
}

export async function verifyPasswordRecovery(tokens: RecoveryTokens): Promise<RecoveryVerification> {
  // The reset link must never install a session in the main app client.
  const { auth } = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      storageKey: 'eduflow-password-recovery',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  try {
    const { data, error } = await auth.setSession(tokens);
    if (error) {
      const kind = classifyAuthError(error);
      if (kind === 'network' || kind === 'rate_limit') {
        return {
          kind: 'retry',
          message: kind === 'network'
            ? 'Check your connection, then try verifying the link again.'
            : getFriendlyAuthMessage(kind),
        };
      }
      return { kind: isExpiredRecovery(error) ? 'expired' : 'invalid' };
    }
    if (!data.user || !data.session) return { kind: 'invalid' };

    return {
      kind: 'ready',
      email: data.user.email,
      async updatePassword(password) {
        try {
          const { error: updateError } = await auth.updateUser({ password });
          if (!updateError) {
            // Revoke just this temporary session. Keep the completed update if revocation fails.
            void auth.signOut({ scope: 'local' }).catch(() => {});
            return { kind: 'updated' };
          }
          if (isExpiredRecovery(updateError)) return { kind: 'expired' };
          if (updateError.code === 'same_password') {
            return { kind: 'retry', message: 'Choose a password you haven’t used for this account.' };
          }
          const kind = classifyAuthError(updateError);
          if (kind === 'weak_password' || kind === 'rate_limit') {
            return { kind: 'retry', message: getFriendlyAuthMessage(kind) };
          }
          if (kind === 'network') {
            return { kind: 'retry', message: 'Check your connection, then try saving again.' };
          }
        } catch {
          // The form stays available after an unexpected request failure.
        }
        return { kind: 'retry', message: 'We couldn’t confirm the password update. Please try again.' };
      },
    };
  } catch {
    return { kind: 'invalid' };
  } finally {
    // Stop background work while retaining the isolated in-memory session for the form.
    await auth.dispose();
  }
}
