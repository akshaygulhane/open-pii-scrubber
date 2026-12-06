/** Built-in PII categories. Custom rules may use any other string. */
export type KnownPiiType = 'SIN' | 'POSTAL_CODE' | 'EMAIL' | 'PHONE';

// `string & {}` keeps editor autocomplete for known types while allowing custom ones.
export type PiiType = KnownPiiType | (string & {});

/** Position of a finding on a page. Units/origin are defined by the extractor (e.g. PDF points). */
export interface BoundingBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** What a recognizer's pattern matched, handed to `validate`. */
export interface RecognizerMatch {
  /** Matched text. */
  readonly text: string;
  /** UTF-16 offset of the match start in the scanned text. */
  readonly start: number;
  /** UTF-16 offset one past the match end. */
  readonly end: number;
  /** Raw regex result, for access to capture groups. */
  readonly groups: RegExpExecArray;
}

export interface ValidationResult {
  readonly valid: boolean;
  /**
   * Overrides the recognizer's base `confidence` for this match. Lets a recognizer tier its own
   * score by evidence strength (e.g. separated vs. bare digits). Context words are applied after.
   */
  readonly confidence?: number;
}

/**
 * A deterministic, auditable rule for one kind of PII.
 * Pipeline: pattern match -> validate -> context adjust -> threshold -> overlap resolution.
 */
export interface Recognizer {
  /** Stable identifier, e.g. `ca-sin`. Appears in findings and audit logs. */
  readonly id: string;
  readonly type: PiiType;
  /** Human-readable name. */
  readonly label: string;
  /**
   * Candidate patterns. Use lookarounds to bound matches (the engine does not add boundaries).
   * The engine clones them with the `g` flag, so supplied regexes are never mutated.
   */
  readonly patterns: readonly RegExp[];
  /** Base confidence in [0, 1] when a pattern matches and validation passes. */
  readonly confidence: number;
  /** Rejects false positives (checksums, reserved ranges). May also override confidence. */
  readonly validate?: (match: RecognizerMatch) => boolean | ValidationResult;
  /** Nearby words (case-insensitive, whole-word) that raise confidence. */
  readonly contextWords?: readonly string[];
  /** Nearby words that lower confidence, unless a boosting context word is also present. */
  readonly suppressWords?: readonly string[];
}

export interface Finding {
  readonly type: PiiType;
  /** The matched text. This is raw PII: never log it. */
  readonly text: string;
  /** 1-based page number (always 1 for plain text). */
  readonly page: number;
  readonly bbox?: BoundingBox;
  /** UTF-16 offsets into the scanned text. */
  readonly start: number;
  readonly end: number;
  /** Final confidence in [0, 1], after validation and context adjustment. */
  readonly confidence: number;
  readonly recognizerId: string;
}

export interface DetectOptions {
  /** Recognizers to run. Defaults to all built-ins. */
  readonly recognizers?: readonly Recognizer[];
  /** Restrict to these types. */
  readonly types?: readonly PiiType[];
  /** Drop findings below this confidence. Default 0.5. */
  readonly minConfidence?: number;
  /** Page number to stamp on findings. Default 1. */
  readonly page?: number;
}
