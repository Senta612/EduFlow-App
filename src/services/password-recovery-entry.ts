import { captureWebPasswordRecoveryLink } from './password-recovery-link';

// Strip recovery credentials before Expo Router creates its browser history.
if (typeof document !== 'undefined' && captureWebPasswordRecoveryLink(window.location.href)) {
  window.history.replaceState(window.history.state, '', window.location.pathname);
}
