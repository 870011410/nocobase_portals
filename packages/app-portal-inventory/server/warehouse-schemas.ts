import { z } from 'zod';
import {
  warehouseDictionaries,
  warehouseEditableFields,
} from '../shared/warehouse-fields.js';

type Dictionary = readonly [string, ...string[]];

function dictionary(values: readonly string[], required: boolean) {
  const allowed = z.enum(values as Dictionary);
  return required ? allowed : z.union([allowed, z.literal('')]);
}

const optionalText = (max: number) => z.string().trim().max(max);
const requiredText = (max: number) => z.string().trim().min(1).max(max);

const warehouseInputShape = {
  name: requiredText(255),
  code: z
    .string()
    .trim()
    .min(1)
    .transform((code) => code.toUpperCase())
    .pipe(z.string().max(64)),
  company: dictionary(warehouseDictionaries.companies, true),
  factory: dictionary(warehouseDictionaries.factories, true),
  type: dictionary(warehouseDictionaries.types, true),
  region: dictionary(warehouseDictionaries.regions, false),
  timezone: dictionary(warehouseDictionaries.timezones, false),
  country: dictionary(warehouseDictionaries.countries, false),
  enabled: z.boolean(),
  purposeTransit: dictionary(warehouseDictionaries.transitWarehouses, false),
  pendingInventory: dictionary(warehouseDictionaries.pendingWarehouses, false),
  purposeCode: dictionary(warehouseDictionaries.purposeCodes, false),
  fixedBatch: z.boolean(),
  fixedBatchCode: optionalText(100),
  physicalWarehouse: dictionary(warehouseDictionaries.physicalWarehouses, false),
  enableWms: z.boolean(),
  wmsWarehouse: optionalText(100),
  warehouseCode: optionalText(64),
  syncInventory: z.boolean(),
  externalPartner: z.boolean(),
  thirdParty: z.boolean(),
  frontWarehouse: z.boolean(),
  addressName: requiredText(255),
  contact: optionalText(100),
  mobile: optionalText(50),
  phone: optionalText(50),
  email: optionalText(255),
  postalCode: optionalText(20),
  province: optionalText(100),
  detailAddress: optionalText(500),
} satisfies z.ZodRawShape;

export type WarehouseInput = z.infer<z.ZodObject<typeof warehouseInputShape>>;

export const warehouseInput: z.ZodType<WarehouseInput> =
  z.strictObject(warehouseInputShape);

export interface WarehouseView extends WarehouseInput {
  readonly id: string;
  readonly status: 'draft' | 'official';
  readonly createdAt: string | null;
  readonly createdBy: string;
  readonly updatedAt: string | null;
  readonly updatedBy: string;
}

/** Guards the editable field list against drift between the shared field table and the validation schema. */
const schemaKeys = Object.keys(warehouseInputShape).sort();
const expectedKeys = [...warehouseEditableFields].sort();
if (schemaKeys.join(',') !== expectedKeys.join(',')) {
  throw new Error(
    'warehouseInput keys do not match warehouseEditableFields: ' +
      schemaKeys.join(',') +
      ' vs ' +
      expectedKeys.join(','),
  );
}
