import { describe, expect, it } from 'vitest';

import { sumIntegers } from '../../client/lib/utils';

describe('sumIntegers', () => {
  it('adds up every integer from 1 to 100', () => {
    expect(sumIntegers(1, 100)).toBe(5050);
  });

  it('includes both ends and accepts a reversed range', () => {
    expect(sumIntegers(3, 3)).toBe(3);
    expect(sumIntegers(100, 1)).toBe(5050);
  });
});
