import type { Recognizer } from './types.js';

/** Characters either side of a match searched for context words. */
export const CONTEXT_WINDOW = 40;
/** Added to confidence when a context word is nearby. */
export const CONTEXT_BOOST = 0.3;
/** Subtracted when a suppress word is nearby and no context word is. */
export const CONTEXT_PENALTY = 0.25;

const cache = new WeakMap<readonly string[], RegExp>();

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Compiles a word list to one global, case-insensitive regex. Boundaries use Unicode-aware
 * lookarounds because `\b` is ASCII-only (it would break on e.g. "téléphone").
 * Spaces inside a phrase match any run of whitespace.
 */
function compile(words: readonly string[]): RegExp {
  let re = cache.get(words);
  if (!re) {
    const alternation = words.map((w) => escapeRegExp(w.trim()).replace(/\s+/g, '\\s+')).join('|');
    re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternation})(?![\\p{L}\\p{N}])`, 'giu');
    cache.set(words, re);
  }
  return re;
}

/**
 * True if a listed word occurs fully inside [from, to). The regex runs over the whole text so
 * lookbehinds see real neighbouring characters rather than an artificial slice edge.
 */
function hasWordIn(words: readonly string[], text: string, from: number, to: number): boolean {
  if (words.length === 0 || to <= from) return false;
  const re = compile(words);
  re.lastIndex = Math.max(0, from);
  const m = re.exec(text);
  return m !== null && m.index + m[0].length <= to;
}

function nearby(words: readonly string[], text: string, start: number, end: number): boolean {
  return (
    hasWordIn(words, text, start - CONTEXT_WINDOW, start) ||
    hasWordIn(words, text, end, end + CONTEXT_WINDOW)
  );
}

export function clamp01(n: number): number {
  return Math.min(1, Math.max(0, Math.round(n * 100) / 100));
}

/**
 * Adjusts `confidence` using the recognizer's context words around [start, end).
 * Boost wins over penalty so a labelled value ("SIN: ...") is never suppressed.
 */
export function applyContext(
  confidence: number,
  recognizer: Pick<Recognizer, 'contextWords' | 'suppressWords'>,
  text: string,
  start: number,
  end: number,
): number {
  if (recognizer.contextWords && nearby(recognizer.contextWords, text, start, end)) {
    return clamp01(confidence + CONTEXT_BOOST);
  }
  if (recognizer.suppressWords && nearby(recognizer.suppressWords, text, start, end)) {
    return clamp01(confidence - CONTEXT_PENALTY);
  }
  return clamp01(confidence);
}
