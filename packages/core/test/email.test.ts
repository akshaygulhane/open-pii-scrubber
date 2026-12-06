import { describe, expect, it } from 'vitest';
import { detect } from '../src/engine.js';
import { emailRecognizer } from '../src/recognizers/email.js';

const scan = (text: string) => detect(text, { recognizers: [emailRecognizer] });

describe('email recognizer', () => {
  it.each([
    'jane.doe@example.com',
    'j+tag@mail.example.ca',
    'first_last-1@sub.domain.example.org',
    'user%x@example.co.uk',
  ])('detects %j', (email) => {
    const [f, ...rest] = scan(`Reach me at ${email}, thanks`);
    expect(rest).toHaveLength(0);
    expect(f).toMatchObject({ type: 'EMAIL', text: email, recognizerId: 'email' });
    expect(f?.confidence).toBeGreaterThanOrEqual(0.9);
  });

  it('excludes trailing sentence punctuation', () => {
    expect(scan('Write to jane@example.com.')[0]?.text).toBe('jane@example.com');
    expect(scan('(jane@example.com)')[0]?.text).toBe('jane@example.com');
  });

  it('finds multiple addresses with correct offsets', () => {
    const text = 'a@example.com; b@example.org';
    const found = scan(text);
    expect(found.map((f) => text.slice(f.start, f.end))).toEqual([
      'a@example.com',
      'b@example.org',
    ]);
  });

  it.each([
    'jane@example', // no TLD
    'jane@.example.com',
    'jane@-example.com',
    'jane@example-.com',
    'jane@@example.com',
    '@example.com',
    'jane..doe@example.com',
    '.jane@example.com',
    'jane.@example.com',
    'jane@example.c', // TLD too short
  ])('rejects %j', (bad) => {
    expect(scan(bad)).toEqual([]);
  });

  it('rejects over-long local parts and labels', () => {
    expect(scan(`${'a'.repeat(65)}@example.com`)).toEqual([]);
    expect(scan(`jane@${'a'.repeat(64)}.com`)).toEqual([]);
  });

  it('stays fast on pathological input', () => {
    const start = performance.now();
    scan('a'.repeat(50_000) + '!');
    scan('a@' + 'b-'.repeat(25_000));
    expect(performance.now() - start).toBeLessThan(1_000);
  });
});
