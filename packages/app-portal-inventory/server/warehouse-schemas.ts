import { z } from 'zod';

export interface WarehouseFields {
  code: string;
  name: string;
  address: string;
  manager: string;
}
const requiredText = z.string().trim().min(1).max(255);
export const warehouseFields: z.ZodType<WarehouseFields> = z.strictObject({
  code: requiredText,
  name: requiredText,
  address: requiredText,
  manager: requiredText,
});
export const warehouseStatuses = ['draft', 'official'] as const;
export type WarehouseStatus = (typeof warehouseStatuses)[number];
export interface WarehouseView extends WarehouseFields {
  id: string;
  enabled: boolean;
  status: WarehouseStatus;
  yicangCode: string;
  company: string;
  factory: string;
  type: string;
  area: string;
  wmsEnabled: boolean;
  syncToYicang: boolean;
  yicangExternalPartner: boolean;
  yicangThirdParty: boolean;
  createdAt: string | null;
}
export const warehouseView: z.ZodType<WarehouseView> = z.strictObject({
  id: z.uuid(),
  code: requiredText,
  name: requiredText,
  address: requiredText,
  manager: requiredText,
  enabled: z.boolean(),
  status: z.enum(warehouseStatuses),
  yicangCode: z.string(),
  company: z.string(),
  factory: z.string(),
  type: z.string(),
  area: z.string(),
  wmsEnabled: z.boolean(),
  syncToYicang: z.boolean(),
  yicangExternalPartner: z.boolean(),
  yicangThirdParty: z.boolean(),
  createdAt: z.string().nullable(),
});
