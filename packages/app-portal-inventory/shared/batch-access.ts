export const productionLotCollection = 'inventoryProductionLots';
export const batchCollection = 'inventoryBatches';
export const batchCounterCollection = 'inventoryBatchCounters';

export const productionLotAccess = {
  type: 'composite',
  id: 'inventory.productionLots',
} as const;

export const batchAccess = {
  type: 'composite',
  id: 'inventory.batches',
} as const;
