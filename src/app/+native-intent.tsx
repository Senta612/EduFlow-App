import 'react-native-url-polyfill/auto';

import { captureNativePasswordRecoveryLink } from '../services/password-recovery-link';

export function redirectSystemPath({ path }: { path: string }): string {
  return captureNativePasswordRecoveryLink(path);
}
