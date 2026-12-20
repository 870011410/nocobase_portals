import { z } from 'zod';
import {
  canonicalDecimal,
  grossWeightPattern,
  hasCartonUnit,
  isPositiveDecimal,
  quantityPattern,
  unitsPerCartonPattern,
} from '../shared/batch-rules.js';

/** Trimmed text that keeps its internal characters, its case and leading zeros. */
const lineText = z.string().trim().min(1).max(128);

export interface ProductionLotFields {
  productionNo: string;
  purchaseNo: string;
  lineNo: string;
  supplierShortName: string;
  sku: string;
  quantity: string;
}

export const productionLotFields: z.ZodType<ProductionLotFields> =
  z.strictObject({
    productionNo: z.string().trim().min(1).max(128),
    purchaseNo: z.string().trim().min(1).max(128),
    lineNo: lineText,
    supplierShortName: z.string().trim().min(1).max(128),
    sku: z.string().trim().min(1).max(128),
    quantity: z
      .string()
      .trim()
      .refine(
        (value) => quantityPattern.test(value) && isPositiveDecimal(value),
        {
          message:
            'Use a positive number with up to 12 integer and 6 decimal places.',
        },
      )
      .transform((value) => canonicalDecimal(value)),
  });

export const batchCreateInput: z.ZodType<{ productionLotId: string }> =
  z.strictObject({ productionLotId: z.uuid() });

const cursor = z.string().trim().min(1).max(64).optional();
const pageSize = z.coerce.number().int().min(1).max(50).optional().default(20);

export interface PageQuery {
  pageSize: number;
  cursor?: string;
}

export interface ProductionLotListQuery extends PageQuery {
  search: string;
}

export const productionLotListQuery: z.ZodType<ProductionLotListQuery> =
  z.object({
    search: z.string().trim().max(128).optional().default(''),
    pageSize,
    cursor,
  });

export interface BatchListQuery extends PageQuery {
  batchNo?: string;
  productionNo?: string;
  productionLotId?: string;
}

export const batchListQuery: z.ZodType<BatchListQuery> = z.object({
  batchNo: z.string().trim().max(32).optional(),
  productionNo: z.string().trim().max(128).optional(),
  productionLotId: z.string().trim().max(64).optional(),
  pageSize,
  cursor,
});

export interface WarehouseOptionQuery extends PageQuery {
  search: string;
}

export const warehouseOptionQuery: z.ZodType<WarehouseOptionQuery> = z.object({
  search: z.string().trim().max(128).optional().default(''),
  pageSize,
  cursor,
});

const maintenanceKeys = [
  'fnsku',
  'fbaId',
  'sellerSku',
  'warehouseId',
  'cartonSpec',
  'unitsPerCarton',
  'grossWeightKg',
] as const;
type MaintenanceKey = (typeof maintenanceKeys)[number];

export type BatchEditValues = Partial<Record<MaintenanceKey, string | null>>;
export interface BatchEditInput extends BatchEditValues {
  version: number;
}

interface RawBatchEdit extends BatchEditValues {
  version: number;
  fnsku?: string | null;
  fbaId?: string | null;
  sellerSku?: string | null;
  warehouseId?: string | null;
  cartonSpec?: string | null;
  unitsPerCarton?: string | null;
  grossWeightKg?: string | null;
}

const rawBatchEdit = z.strictObject({
  version: z.number().int().min(1),
  fnsku: z.string().trim().max(128).nullable().optional(),
  fbaId: z.string().trim().max(128).nullable().optional(),
  sellerSku: z.string().trim().max(128).nullable().optional(),
  warehouseId: z.uuid().nullable().optional(),
  cartonSpec: z.string().trim().max(128).nullable().optional(),
  unitsPerCarton: z.string().trim().max(9).nullable().optional(),
  grossWeightKg: z.string().trim().max(16).nullable().optional(),
});

/**
 * Validate the maintenance values, then keep only the keys the caller sent:
 * an omitted value stays as it is, while null or a blank value clears it.
 */
export const batchEditInput: z.ZodType<BatchEditInput, RawBatchEdit> =
  rawBatchEdit
    .superRefine((value, context) => {
      const issue = (field: MaintenanceKey, message: string) =>
        context.addIssue({ code: 'custom', path: [field], message });
      if (value.cartonSpec && !hasCartonUnit(value.cartonSpec))
        issue(
          'cartonSpec',
          'End the specification with a length unit such as cm.',
        );
      if (
        value.unitsPerCarton &&
        !unitsPerCartonPattern.test(value.unitsPerCarton)
      )
        issue('unitsPerCarton', 'Use a whole number from 1 to 999999999.');
      if (
        value.grossWeightKg &&
        !(
          grossWeightPattern.test(value.grossWeightKg) &&
          isPositiveDecimal(value.grossWeightKg)
        )
      )
        issue(
          'grossWeightKg',
          'Use a positive weight in kg with at most 3 decimal places.',
        );
    })
    .transform((value): BatchEditInput => {
      const result: BatchEditInput = { version: value.version };
      for (const key of maintenanceKeys) {
        const next = value[key];
        if (next === undefined) continue;
        if (next === null || next === '') result[key] = null;
        else
          result[key] = key === 'grossWeightKg' ? canonicalDecimal(next) : next;
      }
      return result;
    });

export const batchIdParam: z.ZodType<{ id: string }> = z.object({
  id: z.uuid(),
});

export const savedBatch: z.ZodType<{ id: string; batchNo: string }> =
  z.strictObject({
    id: z.uuid(),
    batchNo: z.string(),
  });
