import { z } from 'zod';
import {
  warehouseStatuses,
  type WarehouseStatus,
} from '../shared/warehouse-fields.js';

const optionalText = (max: number) => z.string().trim().max(max);
const requiredText = (max: number) => z.string().trim().min(1).max(max);

/** The business fields of a warehouse; server-managed columns are not part of it. */
export interface WarehouseFields {
  name: string;
  code: string;
  company: string;
  factory: string;
  type: string;
  region: string;
  timezone: string;
  country: string;
  /** Read-only on the pages; optional here so an edit that omits it never clears the stored value. */
  enabled?: boolean;
  purposeTransit: string;
  pendingInventory: string;
  purposeCode: string;
  fixedBatch: boolean;
  fixedBatchCode: string;
  physicalWarehouse: string;
  enableWms: boolean;
  wmsWarehouse: string;
  easyWarehouseCode: string;
  syncInventory: boolean;
  externalPartner: boolean;
  thirdParty: boolean;
  frontWarehouse: boolean;
  addressName: string;
  contact: string;
  mobile: string;
  phone: string;
  email: string;
  postalCode: string;
  province: string;
  detailAddress: string;
}

export interface WarehouseView extends Omit<WarehouseFields, 'enabled'> {
  id: string;
  status: WarehouseStatus;
  enabled: boolean;
  createdAt: string | null;
  createdBy: string;
  updatedAt: string | null;
  updatedBy: string;
}

export interface WarehouseListQuery {
  q: string;
  status?: WarehouseStatus;
  enabled?: boolean;
  enableWms?: boolean;
  syncInventory?: boolean;
  thirdParty?: boolean;
  page: number;
  pageSize: number;
}

/** The dictionary-backed fields are free strings bounded by their column length; the pages offer the dictionaries. */
const warehouseFieldsShape = {
  name: requiredText(255),
  code: requiredText(64),
  company: requiredText(200),
  factory: requiredText(200),
  type: requiredText(100),
  region: optionalText(100),
  timezone: optionalText(100),
  country: optionalText(100),
  enabled: z.boolean().optional(),
  purposeTransit: optionalText(200),
  pendingInventory: optionalText(200),
  purposeCode: optionalText(100),
  fixedBatch: z.boolean(),
  fixedBatchCode: optionalText(100),
  physicalWarehouse: optionalText(200),
  enableWms: z.boolean(),
  wmsWarehouse: optionalText(200),
  easyWarehouseCode: optionalText(100),
  syncInventory: z.boolean(),
  externalPartner: z.boolean(),
  thirdParty: z.boolean(),
  frontWarehouse: z.boolean(),
  addressName: requiredText(255),
  contact: optionalText(100),
  mobile: optionalText(50),
  phone: optionalText(50),
  email: optionalText(255),
  postalCode: optionalText(30),
  province: optionalText(100),
  detailAddress: optionalText(500),
};

/** The complete business input of a warehouse create or edit. Server-managed columns are rejected. */
export const warehouseFields: z.ZodType<WarehouseFields> =
  z.strictObject(warehouseFieldsShape);

export const warehouseView: z.ZodType<WarehouseView> = z.object({
  id: z.uuid(),
  status: z.enum(warehouseStatuses),
  ...warehouseFieldsShape,
  enabled: z.boolean(),
  createdAt: z.string().nullable(),
  createdBy: z.string(),
  updatedAt: z.string().nullable(),
  updatedBy: z.string(),
});

const booleanQuery = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');

export const warehouseListQuery: z.ZodType<WarehouseListQuery> = z.object({
  q: z.string().trim().max(100).optional().default(''),
  status: z.enum(warehouseStatuses).optional(),
  enabled: booleanQuery.optional(),
  enableWms: booleanQuery.optional(),
  syncInventory: booleanQuery.optional(),
  thirdParty: booleanQuery.optional(),
  page: z.coerce.number().int().min(1).max(100_000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const warehouseIdParam: z.ZodType<{ id: string }> = z.object({
  id: z.uuid(),
});

/** Normalize a stored row into the JSON shape the pages expect. */
export function toWarehouseView(
  row: Record<string, unknown>,
): Record<string, unknown> {
  const text = (value: unknown): string => {
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean')
      return String(value);
    return '';
  };
  const flag = (value: unknown): boolean =>
    value === true || value === 1 || value === '1' || value === 'true';
  const timestamp = (value: unknown): string | null => {
    if (value == null) return null;
    if (value instanceof Date) return value.toISOString();
    if (typeof value === 'string') return value;
    if (typeof value === 'number') return new Date(value).toISOString();
    return null;
  };
  return {
    id: text(row.id),
    status: text(row.status) === 'official' ? 'official' : 'draft',
    code: text(row.code),
    name: text(row.name),
    company: text(row.company),
    factory: text(row.factory),
    type: text(row.type),
    region: text(row.region),
    timezone: text(row.timezone),
    country: text(row.country),
    enabled: flag(row.enabled),
    purposeTransit: text(row.purposeTransit),
    pendingInventory: text(row.pendingInventory),
    purposeCode: text(row.purposeCode),
    fixedBatch: flag(row.fixedBatch),
    fixedBatchCode: text(row.fixedBatchCode),
    physicalWarehouse: text(row.physicalWarehouse),
    enableWms: flag(row.enableWms),
    wmsWarehouse: text(row.wmsWarehouse),
    easyWarehouseCode: text(row.easyWarehouseCode),
    syncInventory: flag(row.syncInventory),
    externalPartner: flag(row.externalPartner),
    thirdParty: flag(row.thirdParty),
    frontWarehouse: flag(row.frontWarehouse),
    addressName: text(row.addressName),
    contact: text(row.contact),
    mobile: text(row.mobile),
    phone: text(row.phone),
    email: text(row.email),
    postalCode: text(row.postalCode),
    province: text(row.province),
    detailAddress: text(row.detailAddress),
    createdAt: timestamp(row.createdAt),
    createdBy: text(row.createdBy),
    updatedAt: timestamp(row.updatedAt),
    updatedBy: text(row.updatedBy),
  };
}
