import type { Recognizer } from '../types.js';

/**
 * Pragmatic ASCII email matcher (not a full RFC 5322 parser; quoted local parts and IDN domains
 * are out of scope). The pattern is lookbehind-anchored so it is linear on long runs of
 * local-part characters, then `validate` enforces length and dot/hyphen rules.
 */
const LOCAL = String.raw`[A-Za-z0-9._%+-]+`;
const LABEL = String.raw`[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?`;

export const emailRecognizer: Recognizer = {
  id: 'email',
  type: 'EMAIL',
  label: 'Email address',
  patterns: [
    new RegExp(`(?<![A-Za-z0-9._%+-])${LOCAL}@(?:${LABEL}\\.)+[A-Za-z]{2,}(?![A-Za-z0-9-])`),
  ],
  confidence: 0.9,
  validate: ({ text }) => {
    const at = text.lastIndexOf('@');
    const local = text.slice(0, at);
    const domain = text.slice(at + 1);
    if (text.length > 254 || local.length > 64) return false;
    if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
    return domain.split('.').every((label) => label.length <= 63);
  },
  contextWords: ['email', 'e-mail', 'courriel', 'contact', 'mailto'],
};
