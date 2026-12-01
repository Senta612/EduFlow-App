import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  captureNativePasswordRecoveryLink,
  captureWebPasswordRecoveryLink,
  parsePasswordRecoveryLink,
  PASSWORD_RESET_REDIRECT_URL,
  takeNativePasswordRecoveryLink,
  takeWebPasswordRecoveryLink,
} from '../src/services/password-recovery-link.ts';

const fragment = '#access_token=sample%2Baccess&refresh_token=sample-refresh&type=recovery';
const expectedLink = {
  kind: 'recovery',
  tokens: { access_token: 'sample+access', refresh_token: 'sample-refresh' },
};

test('reads recovery credentials from native and configured web callbacks', () => {
  const webRedirect = 'https://edu.example/reset-password';
  assert.deepEqual(parsePasswordRecoveryLink(PASSWORD_RESET_REDIRECT_URL + fragment), expectedLink);
  assert.deepEqual(parsePasswordRecoveryLink('eduflow:///reset-password' + fragment), expectedLink);
  assert.deepEqual(parsePasswordRecoveryLink(webRedirect + '/' + fragment, webRedirect), expectedLink);
});

test('rejects unrelated URLs and a different web origin', () => {
  assert.equal(parsePasswordRecoveryLink('eduflow://join' + fragment), null);
  assert.equal(parsePasswordRecoveryLink('eduflow://reset-password/other' + fragment), null);
  assert.equal(parsePasswordRecoveryLink('eduflow://user@reset-password' + fragment), null);
  assert.equal(parsePasswordRecoveryLink('not a URL'), null);
  assert.equal(parsePasswordRecoveryLink(
    'https://other.example/reset-password' + fragment, 'https://edu.example/reset-password',
  ), null);
});

test('distinguishes direct visits and expired links from other invalid callbacks', () => {
  assert.deepEqual(parsePasswordRecoveryLink(PASSWORD_RESET_REDIRECT_URL), { kind: 'missing' });
  assert.deepEqual(parsePasswordRecoveryLink(PASSWORD_RESET_REDIRECT_URL + '#error_code=otp_expired'), { kind: 'expired' });
  assert.deepEqual(parsePasswordRecoveryLink(PASSWORD_RESET_REDIRECT_URL + '?error_code=otp_expired' + fragment), { kind: 'expired' });
  assert.deepEqual(parsePasswordRecoveryLink(PASSWORD_RESET_REDIRECT_URL + '#error=access_denied'), { kind: 'invalid' });
});

test('requires both unambiguous tokens and the recovery type', () => {
  const invalidFragments = [
    fragment.replace('type=recovery', 'type=signup'),
    fragment.replace('&refresh_token=sample-refresh', ''),
    fragment + '&access_token=other',
    fragment + '&type=signup',
    fragment.replace('sample%2Baccess', '%20'),
    fragment.replace('#', '?'),
    '?type=signup' + fragment,
  ];
  for (const value of invalidFragments) {
    assert.deepEqual(parsePasswordRecoveryLink(PASSWORD_RESET_REDIRECT_URL + value), { kind: 'invalid' });
  }
});

test('hands off only the matching native attempt once, with a credential-free route', () => {
  const original = PASSWORD_RESET_REDIRECT_URL + fragment;
  const route = captureNativePasswordRecoveryLink(original);
  assert.match(route, /^\/reset-password\?attempt=\d+$/);
  const id = new URL(route, 'https://edu.example').searchParams.get('attempt') ?? undefined;

  assert.deepEqual(takeNativePasswordRecoveryLink(undefined), { kind: 'missing' });
  assert.deepEqual(takeNativePasswordRecoveryLink('wrong-id'), { kind: 'missing' });
  assert.deepEqual(takeNativePasswordRecoveryLink(id), expectedLink);
  assert.deepEqual(takeNativePasswordRecoveryLink(id), { kind: 'missing' });
  assert.equal(captureNativePasswordRecoveryLink('eduflow://join?code=sample'), 'eduflow://join?code=sample');
});

test('uses the most recent native link when a second link arrives before the screen opens', () => {
  const first = new URL(captureNativePasswordRecoveryLink(PASSWORD_RESET_REDIRECT_URL + fragment), 'https://edu.example');
  const second = new URL(captureNativePasswordRecoveryLink(PASSWORD_RESET_REDIRECT_URL + '#error_code=otp_expired'), 'https://edu.example');
  assert.deepEqual(takeNativePasswordRecoveryLink(first.searchParams.get('attempt') ?? undefined), { kind: 'missing' });
  assert.deepEqual(takeNativePasswordRecoveryLink(second.searchParams.get('attempt') ?? undefined), { kind: 'expired' });
});

test('hands off a web callback once and leaves unrelated URLs alone', () => {
  assert.equal(captureWebPasswordRecoveryLink('https://edu.example/login' + fragment), false);
  assert.deepEqual(takeWebPasswordRecoveryLink(), { kind: 'missing' });
  assert.equal(captureWebPasswordRecoveryLink('https://edu.example/reset-password' + fragment), true);
  assert.deepEqual(takeWebPasswordRecoveryLink(), expectedLink);
  assert.deepEqual(takeWebPasswordRecoveryLink(), { kind: 'missing' });
});
