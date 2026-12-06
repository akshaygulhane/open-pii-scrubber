import { describe, expect, it } from 'vitest';
import { detect } from '../src/engine.js';
import { phoneRecognizer } from '../src/recognizers/phone.js';

const scan = (text: string, minConfidence?: number) =>
  detect(text, {
    recognizers: [phoneRecognizer],
    ...(minConfidence === undefined ? {} : { minConfidence }),
  });

describe('phone recognizer', () => {
  it.each([
    '(416) 555-0199',
    '416-555-0199',
    '416.555.0199',
    '416 555 0199',
    '+1 416 555 0199',
    '1-604-555-0123',
    '(604)555-0123',
    '+1 (212) 555-0147', // US numbers are still PII
  ])('detects formatted %j', (phone) => {
    const [f, ...rest] = scan(`Call ${phone} today`);
    expect(rest).toHaveLength(0);
    expect(f).toMatchObject({ type: 'PHONE', text: phone, recognizerId: 'nanp-phone' });
  });

  it('reports correct offsets', () => {
    const text = 'Tel: (416) 555-0199.';
    const [f] = scan(text);
    expect(text.slice(f?.start, f?.end)).toBe('(416) 555-0199');
  });

  it('scores Canadian area codes above non-Canadian ones', () => {
    const ca = scan('416-555-0199')[0]?.confidence ?? 0;
    const us = scan('212-555-0147')[0]?.confidence ?? 0;
    expect(ca).toBeGreaterThan(us);
  });

  it.each([
    '911-555-0199', // N11 area code
    '416-911-0199', // N11 exchange
    '116-555-0199', // area code cannot start with 1
    '416-155-0199', // exchange cannot start with 1
    '555-0199', // no area code
    '416-555-019', // too short
  ])('rejects %j', (bad) => {
    expect(scan(`x ${bad} x`, 0.1)).toEqual([]);
  });

  it('does not match inside longer digit runs', () => {
    expect(scan('41655501991234', 0.1)).toEqual([]);
  });

  it('still redacts the number part when typos or extensions surround it', () => {
    expect(scan('x 416-555-0199-1234')[0]?.text).toBe('416-555-0199'); // trailing extension
    expect(scan('x (416 555-0199')[0]?.text).toBe('416 555-0199'); // unbalanced parenthesis
  });

  it('requires context for bare 10-digit numbers', () => {
    expect(scan('Order 4165550199')).toEqual([]);
    expect(scan('Cell 4165550199')).toHaveLength(1);
  });

  it('is suppressed next to SIN labels', () => {
    expect(scan('SIN 416-555-0199')[0]?.confidence).toBeLessThan(
      scan('Phone 416-555-0199')[0]?.confidence ?? 0,
    );
  });
});
