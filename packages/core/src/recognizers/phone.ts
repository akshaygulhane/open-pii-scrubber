import type { Recognizer } from '../types.js';

/**
 * North American Numbering Plan phone numbers: [+1] (NXX) NXX-XXXX, where N is 2-9.
 * Rejected: area codes or exchanges of the form N11 (service codes such as 911).
 *
 * Confidence tiers: formatted numbers are strong; bare 10-digit runs are weak (they collide with
 * other identifiers, e.g. 10-digit health card numbers) and need a context word. A known
 * Canadian area code nudges confidence up but is never required, since US numbers are PII too.
 */
const SEP = String.raw`[-. \u00A0]`;

/** Canadian area codes in service at the time of writing. Only used to adjust confidence. */
const CANADIAN_AREA_CODES: ReadonlySet<string> = new Set(
  (
    '204 226 236 249 250 257 263 289 306 343 354 365 367 368 382 403 416 418 431 437 438 450 ' +
    '468 474 506 514 519 548 579 581 584 587 604 613 639 647 672 683 705 709 742 753 778 780 ' +
    '782 807 819 825 867 873 879 902 905 942'
  ).split(' '),
);

export const phoneRecognizer: Recognizer = {
  id: 'nanp-phone',
  type: 'PHONE',
  label: 'Phone number (NANP)',
  patterns: [
    new RegExp(
      `(?<![\\d+])(?:\\+?1${SEP}?)?(?:\\([2-9]\\d{2}\\) ?|[2-9]\\d{2}${SEP}?)[2-9]\\d{2}${SEP}?\\d{4}(?!\\d)`,
    ),
  ],
  confidence: 0.7,
  validate: ({ text }) => {
    const national = text.replace(/\D/g, '').slice(-10);
    const area = national.slice(0, 3);
    const exchange = national.slice(3, 6);
    if (area.endsWith('11') || exchange.endsWith('11')) return false;

    const bare = /^\+?\d+$/.test(text);
    let confidence = bare ? 0.35 : 0.7;
    if (text.startsWith('+1')) confidence += 0.1;
    if (CANADIAN_AREA_CODES.has(area)) confidence += 0.1;
    return { valid: true, confidence };
  },
  contextWords: [
    'tel',
    'telephone',
    'téléphone',
    'phone',
    'cell',
    'cellular',
    'mobile',
    'fax',
    'call',
    'contact',
  ],
  suppressWords: ['invoice', 'tracking', 'serial', 'sin', 'social insurance'],
};
