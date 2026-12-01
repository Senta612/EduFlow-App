export const PASSWORD_RESET_PATH = '/reset-password';
export const PASSWORD_RESET_REDIRECT_URL = 'eduflow://reset-password';

export type RecoveryTokens = { access_token: string; refresh_token: string };

export type PasswordRecoveryLink =
  | { kind: 'missing' | 'expired' | 'invalid' }
  | { kind: 'recovery'; tokens: RecoveryTokens };

export function parsePasswordRecoveryLink(
  input: string,
  redirectUrl = PASSWORD_RESET_REDIRECT_URL,
): PasswordRecoveryLink | null {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }

  const expected = new URL(redirectUrl);
  const pathname = url.pathname.replace(/\/$/, '');
  const matchesPath = url.hostname === expected.hostname &&
    url.port === expected.port && pathname === expected.pathname;
  const matchesNativePath = expected.protocol === 'eduflow:' &&
    !url.host && pathname === PASSWORD_RESET_PATH;

  if (url.protocol !== expected.protocol || url.username || url.password ||
      (!matchesPath && !matchesNativePath)) {
    return null;
  }

  if (!url.hash && !url.search) return { kind: 'missing' };

  const fragment = new URLSearchParams(url.hash.slice(1));
  const errors = [url.searchParams, fragment];
  if (errors.some((params) => params.get('error_code') === 'otp_expired')) {
    return { kind: 'expired' };
  }
  if (errors.some((params) => params.has('error') || params.has('error_code'))) {
    return { kind: 'invalid' };
  }

  // Supabase's implicit recovery callback puts credentials in the fragment.
  // Reject ambiguous callbacks and keep query-string credentials out of the flow.
  const accessTokens = fragment.getAll('access_token');
  const refreshTokens = fragment.getAll('refresh_token');
  const types = fragment.getAll('type');
  if (types.length !== 1 || types[0] !== 'recovery' ||
      accessTokens.length !== 1 || !accessTokens[0]?.trim() ||
      refreshTokens.length !== 1 || !refreshTokens[0]?.trim() ||
      ['type', 'access_token', 'refresh_token'].some((key) => url.searchParams.has(key))) {
    return { kind: 'invalid' };
  }

  return {
    kind: 'recovery',
    tokens: { access_token: accessTokens[0], refresh_token: refreshTokens[0] },
  };
}

let nextAttempt = 0;
let pendingLink: { id: string; link: PasswordRecoveryLink } | undefined;

export function captureNativePasswordRecoveryLink(path: string): string {
  const link = parsePasswordRecoveryLink(path);
  if (!link) return path;

  // Only the attempt identifier enters the navigation state.
  const id = String(++nextAttempt);
  pendingLink = { id, link };
  return `${PASSWORD_RESET_PATH}?attempt=${id}`;
}

export function takeNativePasswordRecoveryLink(id: string | undefined): PasswordRecoveryLink {
  if (!pendingLink || pendingLink.id !== id) return { kind: 'missing' };
  const { link } = pendingLink;
  pendingLink = undefined;
  return link;
}

let pendingWebLink: PasswordRecoveryLink | undefined;

export function captureWebPasswordRecoveryLink(href: string): boolean {
  const url = new URL(href);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;

  const redirectUrl = new URL(PASSWORD_RESET_PATH, url.origin).href;
  const link = parsePasswordRecoveryLink(href, redirectUrl);
  if (!link || link.kind === 'missing') return false;

  pendingWebLink = link;
  return true;
}

export function takeWebPasswordRecoveryLink(): PasswordRecoveryLink {
  const link = pendingWebLink;
  pendingWebLink = undefined;
  return link ?? { kind: 'missing' };
}
