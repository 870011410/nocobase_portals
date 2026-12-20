/**
 * The batch rules shared by the server routes and the pages that preview them.
 *
 * The server is the authority: a value is stored only after the same rule here
 * accepts it, and the page uses these to point at a field before submitting.
 */

/** Quantities allow 12 integer digits and 6 fractional digits. */
export const quantityPattern: RegExp = /^\d{1,12}(?:\.\d{1,6})?$/;

/** Units per carton is a positive whole number of up to 9 digits. */
export const unitsPerCartonPattern: RegExp = /^[1-9]\d{0,8}$/;

/** A carton weight in kg allows 9 integer digits and 3 fractional digits. */
export const grossWeightPattern: RegExp = /^\d{1,9}(?:\.\d{1,3})?$/;

/** Length units a carton specification may end with. */
export const cartonUnits: readonly string[] = [
  'mm',
  'cm',
  'm',
  'in',
  '毫米',
  '厘米',
  '米',
  '英寸',
];

/** Trim edges only: the value keeps its internal characters and its case. */
export function normalizeText(value: string): string {
  return value.trim();
}

/**
 * Drop leading zeros and trailing fractional zeros without rounding. The
 * caller has already checked the pattern and that the value is positive.
 */
export function canonicalDecimal(value: string): string {
  const [integer = '0', fraction = ''] = value.split('.');
  const whole = integer.replace(/^0+(?=\d)/, '');
  const rest = fraction.replace(/0+$/, '');
  return rest ? `${whole}.${rest}` : whole;
}

/** Whether a decimal string is positive after canonicalization. */
export function isPositiveDecimal(value: string): boolean {
  return /[1-9]/.test(value);
}

/** Whether a carton specification ends with a supported length unit. */
export function hasCartonUnit(value: string): boolean {
  const text = value.trim().toLowerCase();
  return cartonUnits.some((unit: string) => text.endsWith(unit));
}

/** The batch number prefix and its fixed width before overflow. */
export const batchNoPrefix: string = 'BTX';
export const batchNoSequenceWidth: number = 6;

/** Compose a batch number from the Shanghai date and the global sequence. */
export function formatBatchNo(
  sequence: number,
  date: Date = new Date(),
): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: string) =>
    parts.find((item: Intl.DateTimeFormatPart) => item.type === type)?.value ??
    '';
  const day = `${part('year')}${part('month')}${part('day')}`;
  return `${batchNoPrefix}${day}${String(sequence).padStart(batchNoSequenceWidth, '0')}`;
}
