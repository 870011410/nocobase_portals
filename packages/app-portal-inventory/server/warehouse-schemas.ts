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
export const warehouseView: z.ZodType<
  WarehouseFields & { id: string; enabled: boolean }
> = z.strictObject({
  id: z.uuid(),
  code: requiredText,
  name: requiredText,
  address: requiredText,
  manager: requiredText,
  enabled: z.boolean(),
});
