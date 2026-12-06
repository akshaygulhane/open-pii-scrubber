import { applyContext, clamp01 } from './context.js';
import { defaultRecognizers } from './recognizers/index.js';
import type { DetectOptions, Finding, Recognizer } from './types.js';

export const DEFAULT_MIN_CONFIDENCE = 0.5;

function asGlobal(pattern: RegExp): RegExp {
  return new RegExp(
    pattern.source,
    pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g',
  );
}

function collect(text: string, recognizer: Recognizer, page: number): Finding[] {
  const out: Finding[] = [];
  for (const pattern of recognizer.patterns) {
    for (const groups of text.matchAll(asGlobal(pattern))) {
      const matched = groups[0];
      if (matched.length === 0) continue;
      const start = groups.index;
      const end = start + matched.length;

      let confidence = recognizer.confidence;
      if (recognizer.validate) {
        const result = recognizer.validate({ text: matched, start, end, groups });
        const valid = typeof result === 'boolean' ? result : result.valid;
        if (!valid) continue;
        if (typeof result === 'object' && result.confidence !== undefined) {
          confidence = result.confidence;
        }
      }

      out.push({
        type: recognizer.type,
        text: matched,
        page,
        start,
        end,
        confidence: applyContext(clamp01(confidence), recognizer, text, start, end),
        recognizerId: recognizer.id,
      });
    }
  }
  return out;
}

/**
 * Greedy overlap resolution: the highest confidence wins, then the longest span, then the
 * earliest start. Accepted findings never overlap, so they are kept sorted and a new candidate
 * only needs checking against its two neighbours.
 */
function resolveOverlaps(candidates: Finding[]): Finding[] {
  const ranked = [...candidates].sort(
    (a, b) =>
      b.confidence - a.confidence || b.end - b.start - (a.end - a.start) || a.start - b.start,
  );
  const accepted: Finding[] = [];
  for (const c of ranked) {
    // Binary search for the first accepted finding starting at/after c.start.
    let lo = 0;
    let hi = accepted.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      const midFinding = accepted[mid];
      if (midFinding && midFinding.start < c.start) lo = mid + 1;
      else hi = mid;
    }
    const prev = accepted[lo - 1];
    const next = accepted[lo];
    if ((prev && prev.end > c.start) || (next && next.start < c.end)) continue;
    accepted.splice(lo, 0, c);
  }
  return accepted;
}

/**
 * Scans `text` and returns non-overlapping findings sorted by position.
 * Pure and synchronous: no I/O, no global state.
 */
export function detect(text: string, options: DetectOptions = {}): Finding[] {
  const {
    recognizers = defaultRecognizers,
    types,
    minConfidence = DEFAULT_MIN_CONFIDENCE,
    page = 1,
  } = options;

  const candidates: Finding[] = [];
  for (const recognizer of recognizers) {
    if (types && !types.includes(recognizer.type)) continue;
    for (const finding of collect(text, recognizer, page)) {
      if (finding.confidence >= minConfidence) candidates.push(finding);
    }
  }
  return resolveOverlaps(candidates);
}
