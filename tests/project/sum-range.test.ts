import { describe, expect, it } from 'vitest';

describe('sum from 1 to 1000', () => {
  it('equals 500500', () => {
    const total = Array.from({ length: 1000 }, (_, index) => index + 1).reduce(
      (sum, value) => sum + value,
      0,
    );

    expect(total).toBe(500500);
  });
});
