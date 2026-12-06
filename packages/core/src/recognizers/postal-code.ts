import type { Recognizer } from '../types.js';

/**
 * Canadian postal code, format A1A 1A1.
 * Canada Post rules encoded in the character classes:
 *  - D, F, I, O, Q, U are never used
 *  - W and Z are never used as the first letter
 * (So first letter is one of ABCEGHJKLMNPRSTVXY; other letters ABCEGHJKLMNPRSTVWXYZ.)
 *
 * The single space is the official format; the unspaced form collides with IDs and hashes,
 * so it scores below the default threshold unless a context word ("postal code", "address") helps.
 */
const FIRST = '[ABCEGHJ-NPRSTVXY]';
const LETTER = '[ABCEGHJ-NPRSTV-Z]';

export const postalCodeRecognizer: Recognizer = {
  id: 'ca-postal-code',
  type: 'POSTAL_CODE',
  label: 'Canadian postal code',
  patterns: [
    new RegExp(
      `(?<![A-Za-z0-9])${FIRST}\\d${LETTER}[ \\u00A0]?\\d${LETTER}\\d(?![A-Za-z0-9])`,
      'i',
    ),
  ],
  confidence: 0.6,
  validate: ({ text }) => ({ valid: true, confidence: /^\S{6}$/.test(text) ? 0.4 : 0.6 }),
  contextWords: [
    'postal code',
    'postal',
    'code postal',
    'postcode',
    'zip',
    'address',
    'adresse',
    'mailing',
  ],
  suppressWords: ['serial', 'sku', 'model', 'part', 'invoice', 'order', 'tracking'],
};
