export { cn } from 'cn';

/**
 * Adds up every integer between `from` and `to`, both ends included.
 *
 * @example
 * sumIntegers(1, 100); // 5050
 */
export function sumIntegers(from: number, to: number): number {
  const start = Math.min(from, to);
  const end = Math.max(from, to);
  let total = 0;
  for (let value = start; value <= end; value += 1) {
    total += value;
  }
  return total;
}
