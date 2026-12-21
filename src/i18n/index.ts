import messages from './es-MX.json';

/**
 * Every user-facing string lives in es-MX.json. The rest of the code is in English.
 * `t('auth.signIn')` reads the dotted path; a missing key is a bug, so it returns the key.
 *
 * `t('transfer.done', { name, site })` fills `{{name}}` and `{{site}}` in the string. The values
 * are substituted as given — the caller formats money and dates first, with `lib/format.ts`.
 */
export type Messages = typeof messages;

export type TranslationValues = Record<string, string | number>;

export function t(path: string, values?: TranslationValues): string {
  const value = path
    .split('.')
    .reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], messages);

  if (typeof value !== 'string') return path;
  if (!values) return value;

  return value.replace(/\{\{(\w+)\}\}/g, (placeholder, name: string) =>
    name in values ? String(values[name]) : placeholder,
  );
}

export { messages };
