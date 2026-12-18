import messages from './es-MX.json';

/**
 * Every user-facing string lives in es-MX.json. The rest of the code is in English.
 * `t('auth.signIn')` reads the dotted path; a missing key is a bug, so it returns the key.
 */
export type Messages = typeof messages;

export function t(path: string): string {
  const value = path
    .split('.')
    .reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], messages);
  return typeof value === 'string' ? value : path;
}

export { messages };
