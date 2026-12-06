import type { Recognizer } from '../types.js';
import { luhnValid } from '../validators/luhn.js';

/**
 * Canadian Social Insurance Number: 9 digits, Luhn checksum (documented by ESDC).
 *
 * A random 9-digit string passes Luhn 10% of the time, so evidence is tiered:
 *  - consistently separated (123-456-789 / 123 456 789): strong format signal
 *  - bare 9 digits: weak on its own, only reported with a context word like "SIN"
 */
const SEPARATED_CONFIDENCE = 0.75;
const BARE_CONFIDENCE = 0.4;

// Not part of a longer digit run (also rejects "123 456 789 012" and "12-123-456-789").
const NOT_AFTER = String.raw`(?<!\d|\d[ -])`;
const NOT_BEFORE = String.raw`(?!\d|[ -]\d)`;

export const sinRecognizer: Recognizer = {
  id: 'ca-sin',
  type: 'SIN',
  label: 'Canadian Social Insurance Number',
  patterns: [
    new RegExp(`${NOT_AFTER}\\d{3}-\\d{3}-\\d{3}${NOT_BEFORE}`),
    new RegExp(`${NOT_AFTER}\\d{3} \\d{3} \\d{3}${NOT_BEFORE}`),
    new RegExp(`${NOT_AFTER}\\d{9}${NOT_BEFORE}`),
  ],
  confidence: SEPARATED_CONFIDENCE,
  validate: ({ text }) => {
    const digits = text.replace(/\D/g, '');
    if (digits.length !== 9) return false;
    if (/^(\d)\1{8}$/.test(digits)) return false; // 000000000, 111111111, ...
    if (!luhnValid(digits)) return false;
    return { valid: true, confidence: digits === text ? BARE_CONFIDENCE : SEPARATED_CONFIDENCE };
  },
  contextWords: [
    'SIN',
    'S.I.N.',
    'social insurance',
    'social insurance number',
    'NAS',
    "numéro d'assurance sociale",
    'numero d assurance sociale',
  ],
  suppressWords: [
    'invoice',
    'order',
    'tracking',
    'serial',
    'account',
    'reference',
    'ref',
    'confirmation',
    'phone',
    'tel',
    'fax',
  ],
};
