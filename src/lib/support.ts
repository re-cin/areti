import { Linking } from 'react-native';

/** Where users reach the areti team (Help & Support, Terms). */
export const SUPPORT_EMAIL = 'areti-official@gmail.com';

/** Opens the user's email app with a message to the areti team. */
export function emailSupport(subject = 'areti support') {
  void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`);
}
