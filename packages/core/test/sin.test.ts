import { describe, expect, it } from 'vitest';
import { detect } from '../src/engine.js';
import { sinRecognizer } from '../src/recognizers/sin.js';

const scan = (text: string, minConfidence?: number) =>
  detect(text, {
    recognizers: [sinRecognizer],
    ...(minConfidence === undefined ? {} : { minConfidence }),
  });

describe('SIN recognizer', () => {
  it.each([
    ['046-454-286', '046-454-286'],
    ['046 454 286', '046 454 286'],
    ['123-456-782', '123-456-782'],
    ['130 692 544', '130 692 544'],
  ])('detects separated SIN in %j', (input, expected) => {
    const [f, ...rest] = scan(`Applicant ${input} filed.`);
    expect(rest).toHaveLength(0);
    expect(f).toMatchObject({ type: 'SIN', text: expected, recognizerId: 'ca-sin', page: 1 });
    expect(f?.confidence).toBeGreaterThanOrEqual(0.75);
  });

  it('reports correct offsets', () => {
    const text = 'SIN: 046 454 286.';
    const [f] = scan(text);
    expect(text.slice(f?.start, f?.end)).toBe('046 454 286');
  });

  it('rejects numbers failing the Luhn checksum', () => {
    expect(scan('123-456-789')).toEqual([]);
    expect(scan('046 454 287')).toEqual([]);
  });

  it('rejects repeated-digit numbers even though some pass Luhn', () => {
    expect(scan('SIN 000 000 000')).toEqual([]);
    expect(scan('SIN 111-111-111')).toEqual([]);
  });

  it('ignores a bare 9-digit number without context (weak evidence)', () => {
    expect(scan('Ticket 046454286 closed')).toEqual([]);
    expect(scan('Ticket 046454286 closed', 0.3)).toHaveLength(1);
  });

  it('reports a bare 9-digit number when a context word is present', () => {
    const [f] = scan('Social Insurance Number: 046454286');
    expect(f?.text).toBe('046454286');
    expect(f?.confidence).toBeCloseTo(0.7);
  });

  it('supports French context words', () => {
    expect(scan("Numéro d'assurance sociale : 046454286")).toHaveLength(1);
    expect(scan('NAS 046454286')).toHaveLength(1);
  });

  it('does not match inside longer digit runs', () => {
    expect(scan('0464542861')).toEqual([]);
    expect(scan('SIN 046 454 286 123')).toEqual([]);
    expect(scan('12-046-454-286')).toEqual([]);
  });

  it('rejects mixed separators', () => {
    expect(scan('046-454 286')).toEqual([]);
  });

  it('lowers confidence next to suppress words but never below a labelled SIN', () => {
    const plain = scan('046-454-286')[0];
    const suppressed = scan('Invoice 046-454-286')[0];
    expect(suppressed?.confidence).toBeLessThan(plain?.confidence ?? 0);
    expect(scan('Invoice reference, SIN 046-454-286')[0]?.confidence).toBeGreaterThan(
      plain?.confidence ?? 1,
    );
  });

  it('is not fooled by "sin" inside other words', () => {
    // "casino" must not count as the context word "SIN"
    expect(scan('casino 046454286')).toEqual([]);
  });
});
