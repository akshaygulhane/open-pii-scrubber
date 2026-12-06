import { describe, expect, it } from 'vitest';
import { defaultRecognizers, detect, type Recognizer } from '../src/index.js';

describe('detect (default recognizers)', () => {
  const text = [
    'Patient: Test Person',
    'SIN: 046-454-286',
    'Phone: (416) 555-0199',
    'Email: test.person@example.com',
    'Address: 100 Example St, Toronto ON M5V 2T6',
  ].join('\n');

  it('finds each PII type, sorted by position, with exact spans', () => {
    const findings = detect(text);
    expect(findings.map((f) => f.type)).toEqual(['SIN', 'PHONE', 'EMAIL', 'POSTAL_CODE']);
    for (const f of findings) expect(text.slice(f.start, f.end)).toBe(f.text);
    expect(findings.map((f) => f.start)).toEqual(
      [...findings.map((f) => f.start)].sort((a, b) => a - b),
    );
  });

  it('returns nothing for clean text', () => {
    expect(detect('The quick brown fox jumps over 13 lazy dogs on 2024-01-15.')).toEqual([]);
  });

  it('does not report a date, price or short number as PII', () => {
    expect(detect('Total $1,234,567.89 due 2024-01-15, ref 12345')).toEqual([]);
  });

  it('restricts by type', () => {
    expect(detect(text, { types: ['EMAIL'] }).map((f) => f.type)).toEqual(['EMAIL']);
  });

  it('stamps the page number', () => {
    expect(detect('SIN 046-454-286', { page: 7 })[0]?.page).toBe(7);
  });

  it('respects minConfidence', () => {
    expect(detect('jane@example.com')).toHaveLength(1); // 0.9 without context
    expect(detect('jane@example.com', { minConfidence: 0.95 })).toEqual([]);
  });

  it('is deterministic and repeatable (no regex lastIndex leakage)', () => {
    expect(detect(text)).toEqual(detect(text));
  });

  it('never emits overlapping findings', () => {
    const findings = detect('046 454 286 416 555 0199 046454286 jane@example.com M5V 2T6', {
      minConfidence: 0,
    });
    for (let i = 1; i < findings.length; i++) {
      expect((findings[i - 1] as { end: number }).end).toBeLessThanOrEqual(
        (findings[i] as { start: number }).start,
      );
    }
  });

  it('exposes the built-in recognizer ids uniquely', () => {
    const ids = defaultRecognizers.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('detect (custom recognizers)', () => {
  const pattern = /EMP-\d{5}/;
  const employee: Recognizer = {
    id: 'custom-emp',
    type: 'EMPLOYEE_ID',
    label: 'Employee ID',
    patterns: [pattern],
    confidence: 0.8,
  };

  it('runs custom recognizers and does not mutate their regexes', () => {
    const found = detect('ids EMP-12345 and EMP-67890', { recognizers: [employee] });
    expect(found.map((f) => f.text)).toEqual(['EMP-12345', 'EMP-67890']);
    expect(pattern.global).toBe(false);
    expect(pattern.lastIndex).toBe(0);
  });

  it('applies validate and its confidence override', () => {
    const r: Recognizer = {
      ...employee,
      validate: ({ text }) => ({ valid: !text.endsWith('0'), confidence: 0.6 }),
    };
    const found = detect('EMP-12345 EMP-12340', { recognizers: [r] });
    expect(found).toHaveLength(1);
    expect(found[0]?.confidence).toBe(0.6);
  });

  it('boosts with context words and clamps to 1', () => {
    const r: Recognizer = { ...employee, confidence: 0.9, contextWords: ['employee'] };
    expect(detect('Employee EMP-12345', { recognizers: [r] })[0]?.confidence).toBe(1);
  });

  it('only searches context words within the window', () => {
    const r: Recognizer = { ...employee, confidence: 0.5, contextWords: ['employee'] };
    const far = `Employee ${'x '.repeat(40)}EMP-12345`;
    expect(detect(far, { recognizers: [r] })[0]?.confidence).toBe(0.5);
  });

  it('prefers the higher-confidence recognizer on overlap', () => {
    const weak: Recognizer = { ...employee, id: 'weak', confidence: 0.6 };
    const strong: Recognizer = { ...employee, id: 'strong', confidence: 0.9 };
    const found = detect('EMP-12345', { recognizers: [weak, strong] });
    expect(found.map((f) => f.recognizerId)).toEqual(['strong']);
  });

  it('prefers the longer span when confidence ties', () => {
    const short: Recognizer = { ...employee, id: 'short', patterns: [/EMP-\d{3}/] };
    const long: Recognizer = { ...employee, id: 'long' };
    const found = detect('EMP-12345', { recognizers: [short, long] });
    expect(found.map((f) => f.recognizerId)).toEqual(['long']);
  });
});
