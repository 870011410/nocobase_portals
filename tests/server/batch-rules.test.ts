import { describe, expect, it } from 'vitest';
import {
  canonicalDecimal,
  formatBatchNo,
  grossWeightPattern,
  hasCartonUnit,
  isPositiveDecimal,
  quantityPattern,
  unitsPerCartonPattern,
} from '../../packages/app-portal-inventory/shared/batch-rules.js';

describe('batch numbers', () => {
  it('continues one global sequence across Shanghai days', () => {
    // 15:00 UTC is 23:00 in Shanghai on the same day.
    expect(formatBatchNo(9, new Date('2026-12-20T15:00:00Z'))).toBe(
      'BTX20261220000009',
    );
    // The next day keeps counting: no reset, so the sequence is 000010.
    expect(formatBatchNo(10, new Date('2026-12-21T15:00:00Z'))).toBe(
      'BTX20261221000010',
    );
    // Late UTC evening is already the next Shanghai day.
    expect(formatBatchNo(11, new Date('2026-12-21T16:30:00Z'))).toBe(
      'BTX20261222000011',
    );
    // A sequence wider than six digits keeps its full length.
    expect(formatBatchNo(1234567, new Date('2026-12-22T02:00:00Z'))).toBe(
      'BTX202612221234567',
    );
  });
});

describe('value rules', () => {
  it('accepts 12 integer and 6 decimal digits for a quantity', () => {
    expect(quantityPattern.test('999999999999.999999')).toBe(true);
    expect(quantityPattern.test('000080')).toBe(true);
    expect(isPositiveDecimal('000080')).toBe(true);
    expect(isPositiveDecimal('0.000')).toBe(false);
    expect(quantityPattern.test('1234567890123')).toBe(false);
    expect(quantityPattern.test('1.1234567')).toBe(false);
    expect(quantityPattern.test('-1')).toBe(false);
    expect(canonicalDecimal('0080.500')).toBe('80.5');
  });

  it('accepts nine whole digits for units per carton', () => {
    expect(unitsPerCartonPattern.test('999999999')).toBe(true);
    expect(unitsPerCartonPattern.test('1')).toBe(true);
    for (const invalid of ['0', '10.5', '1234567890', '-1', ''])
      expect(unitsPerCartonPattern.test(invalid)).toBe(false);
  });

  it('accepts a kg weight with at most three decimals', () => {
    expect(grossWeightPattern.test('2.5')).toBe(true);
    expect(grossWeightPattern.test('999999999.999')).toBe(true);
    expect(grossWeightPattern.test('3.4567')).toBe(false);
    expect(isPositiveDecimal('0.000')).toBe(false);
  });

  it('requires a length unit on a carton specification', () => {
    expect(hasCartonUnit('40×30×20 cm')).toBe(true);
    expect(hasCartonUnit('40X30X20MM')).toBe(true);
    expect(hasCartonUnit('40×30×20 厘米')).toBe(true);
    expect(hasCartonUnit('40x30x20')).toBe(false);
  });
});
