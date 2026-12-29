import { describe, test, expect } from 'vitest';
import { N, UC, INI, TS, highlight } from '../utils/formatters';

// ── N (number formatter) ──────────────────────────────────────────────────────
describe('N()', () => {
  test('formats integer with commas', () => {
    expect(N(1234567)).toBe('1,234,567');
  });

  test('formats decimal with d=2', () => {
    expect(N(1234.567, 2)).toBe('1,234.57');
  });

  test('returns "0" for null', () => {
    expect(N(null)).toBe('0');
  });

  test('returns "0" for undefined', () => {
    expect(N(undefined)).toBe('0');
  });

  test('returns "0" for NaN string', () => {
    expect(N('abc')).toBe('0');
  });

  test('handles numeric string', () => {
    expect(N('5000')).toBe('5,000');
  });

  test('handles zero', () => {
    expect(N(0)).toBe('0');
  });
});

// ── UC (utilization colour) ───────────────────────────────────────────────────
describe('UC()', () => {
  test('returns green for util >= hi (default 80)', () => {
    expect(UC(80)).toBe('#28c76f');
    expect(UC(100)).toBe('#28c76f');
  });

  test('returns orange for util >= lo and < hi (default 50–79)', () => {
    expect(UC(50)).toBe('#f0a020');
    expect(UC(79)).toBe('#f0a020');
  });

  test('returns red for util < lo (default 50)', () => {
    expect(UC(0)).toBe('#ea5455');
    expect(UC(49)).toBe('#ea5455');
  });

  test('respects custom hi/lo thresholds', () => {
    expect(UC(70, 80, 65)).toBe('#f0a020'); // between lo=65 and hi=80
    expect(UC(65, 80, 65)).toBe('#f0a020'); // exactly lo
    expect(UC(64, 80, 65)).toBe('#ea5455'); // below lo
    expect(UC(80, 80, 65)).toBe('#28c76f'); // at hi
  });
});

// ── INI (initials) ────────────────────────────────────────────────────────────
describe('INI()', () => {
  test('returns first and last initials uppercased', () => {
    expect(INI('Alice Smith')).toBe('AS');
  });

  test('handles single name', () => {
    expect(INI('Bob')).toBe('BB');
  });

  test('handles extra spaces', () => {
    expect(INI('  Chad   Reynolds  ')).toBe('CR');
  });

  test('returns ?? for empty/null input', () => {
    expect(INI('')).toBe('??');
    expect(INI(null)).toBe('??');
    expect(INI(undefined)).toBe('??');
  });
});

// ── TS (type short label) ─────────────────────────────────────────────────────
describe('TS()', () => {
  test('returns Temp PT for Temporary', () => {
    expect(TS('Regular Part Time - Temporary')).toBe('Temp PT');
  });

  test('returns PT Hrly for Part', () => {
    expect(TS('Part Time Hourly')).toBe('PT Hrly');
  });

  test('returns FT Sal for Salary', () => {
    expect(TS('Regular Full Time - Salary')).toBe('FT Sal');
  });

  test('returns FT Hrly as default', () => {
    expect(TS('Regular Full Time - Hourly')).toBe('FT Hrly');
  });
});

// ── highlight ─────────────────────────────────────────────────────────────────
describe('highlight()', () => {
  test('wraps matched text in <mark>', () => {
    expect(highlight('Alice Smith', 'Alice')).toBe('<mark class="hl">Alice</mark> Smith');
  });

  test('is case-insensitive', () => {
    expect(highlight('alice smith', 'ALICE')).toContain('<mark class="hl">alice</mark>');
  });

  test('returns original text when query is empty', () => {
    expect(highlight('Alice Smith', '')).toBe('Alice Smith');
  });

  test('returns original text when query is null', () => {
    expect(highlight('Alice Smith', null)).toBe('Alice Smith');
  });

  test('escapes regex special chars in query', () => {
    expect(() => highlight('hello (world)', '(')).not.toThrow();
  });

  test('highlights multiple occurrences', () => {
    const result = highlight('foo foo foo', 'foo');
    expect(result.match(/<mark/g)).toHaveLength(3);
  });
});
