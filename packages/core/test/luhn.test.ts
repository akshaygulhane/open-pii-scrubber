import { describe, expect, it } from 'vitest';
import { luhnValid } from '../src/validators/luhn.js';

describe('luhnValid', () => {
  it('accepts valid numbers', () => {
    expect(luhnValid('046454286')).toBe(true);
    expect(luhnValid('123456782')).toBe(true);
    expect(luhnValid('4539578763621486')).toBe(true);
  });

  it('rejects invalid checksums', () => {
    expect(luhnValid('123456789')).toBe(false);
    expect(luhnValid('046454287')).toBe(false);
  });

  it('rejects empty and non-digit input', () => {
    expect(luhnValid('')).toBe(false);
    expect(luhnValid('046 454 286')).toBe(false);
    expect(luhnValid('abc')).toBe(false);
  });
});
