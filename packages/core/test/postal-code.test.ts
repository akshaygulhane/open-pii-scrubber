import { describe, expect, it } from 'vitest';
import { detect } from '../src/engine.js';
import { postalCodeRecognizer } from '../src/recognizers/postal-code.js';

const scan = (text: string, minConfidence?: number) =>
  detect(text, {
    recognizers: [postalCodeRecognizer],
    ...(minConfidence === undefined ? {} : { minConfidence }),
  });

describe('postal code recognizer', () => {
  it.each(['M5V 2T6', 'H3Z 2Y7', 'V6B 1A1', 'T2P 3M5', 'k1a 0b1', 'M5V\u00A02T6'])(
    'detects %j',
    (code) => {
      const [f] = scan(`Toronto ON ${code}`);
      expect(f).toMatchObject({ type: 'POSTAL_CODE', text: code, recognizerId: 'ca-postal-code' });
    },
  );

  it.each([
    'D1A 1A1', // D never used
    'M5V 2U6', // U never used
    'W1A 1A1', // W never first
    'Z1A 1A1', // Z never first
    'M5F 2T6', // F never used
    'M5V 2T', // incomplete
    '5MV 2T6', // wrong shape
    'M5V  2T6', // two spaces
  ])('rejects %j', (code) => {
    expect(scan(`Address ${code}`)).toEqual([]);
  });

  it('allows W and Z in non-leading positions', () => {
    expect(scan('B3W 4Z5')).toHaveLength(1);
  });

  it('does not match inside longer alphanumeric tokens', () => {
    expect(scan('ID XM5V 2T6')).toEqual([]);
    expect(scan('M5V 2T6X')).toEqual([]);
    expect(scan('M5V 2T61')).toEqual([]);
  });

  it('requires context for the unspaced form', () => {
    expect(scan('Ref M5V2T6')).toEqual([]);
    expect(scan('Postal code: M5V2T6')).toHaveLength(1);
  });

  it('is suppressed by part/serial-number context', () => {
    expect(scan('Serial M5V 2T6')).toEqual([]);
  });
});
