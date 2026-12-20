export type ProductionLot = {
  id: string;
  productionNo: string;
  purchaseNo: string;
  lineNo: string;
  supplierShortName: string;
  sku: string;
  quantity: string;
};

export type Batch = {
  id: string;
  batchNo: string;
  productionLotId: string;
  productionNo: string;
  purchaseNo: string;
  lineNo: string;
  supplierShortName: string;
  sku: string;
  quantity: string;
  fnsku: string;
  fbaId: string;
  sellerSku: string;
  warehouseId: string | null;
  cartonSpec: string;
  unitsPerCarton: string;
  grossWeightKg: string;
  version: number;
  warehouse: WarehouseChoice | null;
};

export type WarehouseChoice = {
  id: string;
  code: string;
  name: string;
  enabled?: boolean;
};

export type WarehouseOption = {
  id: string;
  code: string;
  name: string;
};

export const batchResource = {
  type: 'composite',
  id: 'inventory.batches',
} as const;

export const productionLotResource = {
  type: 'composite',
  id: 'inventory.productionLots',
} as const;

export const warehouseResource = {
  type: 'composite',
  id: 'inventory.warehouses',
} as const;

export type Page<T> = { data: T[]; meta: { nextCursor: string | null } };
