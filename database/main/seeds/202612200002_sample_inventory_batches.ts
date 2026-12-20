import { defineSeed } from '@nocobase/db';

/**
 * One built batch and an unbuilt production number, so the batch list and the
 * detail page have something to show in a fresh sample installation.
 */
export default defineSeed({
  name: '202612200002_sample_inventory_batches',
  sample: true,
  async run(context) {
    const lots = context.repository('inventoryProductionLots');
    const builtLotId = '30000000-0000-4000-8000-000000000001';
    if (await lots.exists({ filter: { id: builtLotId } })) return;
    await lots.createOne({
      values: {
        id: builtLotId,
        productionNo: 'PB-A',
        purchaseNo: 'CG-A',
        lineNo: '020',
        supplierShortName: '甲厂',
        sku: 'SKU-A',
        quantity: '80',
      },
    });
    await lots.createOne({
      values: {
        id: '30000000-0000-4000-8000-000000000002',
        productionNo: 'PB-B',
        purchaseNo: 'CG-A',
        lineNo: '010',
        supplierShortName: '甲厂',
        sku: 'SKU-A',
        quantity: '40',
      },
    });
    const batches = context.repository('inventoryBatches');
    await batches.createOne({
      values: {
        id: '30000000-0000-4000-8000-000000000101',
        batchNo: 'BTX20261220000001',
        productionLotId: builtLotId,
        productionNo: 'PB-A',
        purchaseNo: 'CG-A',
        lineNo: '020',
        supplierShortName: '甲厂',
        sku: 'SKU-A',
        quantity: '80',
      },
    });
    const counters = context.repository('inventoryBatchCounters');
    const counter = await counters.findOne({ filter: { id: 'BTX' } });
    if (counter && Number(counter.value) === 0)
      await counters.updateOne({
        filter: { id: 'BTX' },
        values: { value: 1 },
      });
  },
});
