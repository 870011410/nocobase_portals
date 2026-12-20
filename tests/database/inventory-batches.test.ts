import path from 'node:path';
import { describeMigration } from '@nocobase/app-testing/server';
import { expect } from 'vitest';

describeMigration('202612200001_create_inventory_batches', {
  sources: [
    {
      packageName: 'inventory-test',
      directory: path.resolve(
        import.meta.dirname,
        '../../database/main/migrations',
      ),
    },
  ],
  up: async ({ connection, expectCollection }) => {
    await expectCollection('inventoryProductionLots').toExist();
    await expectCollection('inventoryBatches').toExist();
    await expectCollection('inventoryBatchCounters').toExist();

    const counter = await connection.query
      .selectFrom('inventoryBatchCounters')
      .selectAll()
      .execute();
    expect(counter).toHaveLength(1);
    expect(counter[0]?.id).toBe('BTX');
    expect(Number(counter[0]?.value)).toBe(0);

    const lot = {
      id: 'lot-a',
      productionNo: 'PB-A',
      purchaseNo: 'CG-A',
      lineNo: '020',
      supplierShortName: '甲厂',
      sku: 'SKU-A',
      quantity: '80',
    };
    await connection.query
      .insertInto('inventoryProductionLots')
      .values(lot)
      .execute();
    // The production number is unique and case-sensitive: its other case is a different lot.
    await expect(
      connection.query
        .insertInto('inventoryProductionLots')
        .values({ ...lot, id: 'lot-a2' })
        .execute(),
    ).rejects.toThrow();
    await connection.query
      .insertInto('inventoryProductionLots')
      .values({ ...lot, id: 'lot-lower', productionNo: 'pb-a' })
      .execute();

    // A batch must point at an existing production lot.
    await expect(
      connection.query
        .insertInto('inventoryBatches')
        .values({
          id: 'batch-1',
          batchNo: 'BTX20261220000001',
          productionLotId: 'missing',
          productionNo: 'PB-A',
          purchaseNo: 'CG-A',
          lineNo: '020',
          supplierShortName: '甲厂',
          sku: 'SKU-A',
          quantity: '80',
        })
        .execute(),
    ).rejects.toThrow();
  },
  down: async ({ expectCollection }) => {
    await expectCollection('inventoryBatches').not.toExist();
    await expectCollection('inventoryBatchCounters').not.toExist();
    await expectCollection('inventoryProductionLots').not.toExist();
  },
});
