import { defineMigration, type MigrationDefinition } from '@nocobase/db';

/**
 * Production lots people enter by hand, the batches built from them, and the
 * counter that hands out batch numbers.
 *
 * A batch copies the production lot's purchase details when it is built, so the
 * trace stays readable after the lot or its source access changes. Decimal
 * values are stored as canonical strings: quantities carry up to 12 integer and
 * 6 fractional digits, and 18 significant digits do not survive a float.
 */
const migration: MigrationDefinition = defineMigration({
  name: '202612200001_create_inventory_batches',
  async up({ builder, query }) {
    await builder.createCollection('inventoryProductionLots', (collection) => {
      collection.string('id', { length: 64 }).primary().notNull();
      collection.string('productionNo', { length: 128 }).notNull();
      collection.string('purchaseNo', { length: 128 }).notNull();
      collection.string('lineNo', { length: 128 }).notNull();
      collection.string('supplierShortName', { length: 128 }).notNull();
      collection.string('sku', { length: 128 }).notNull();
      collection.string('quantity', { length: 32 }).notNull();
      collection.unique('productionNo', {
        name: 'uq_inventory_production_lots_production_no',
      });
      collection.index('purchaseNo', {
        name: 'ix_inventory_production_lots_purchase_no',
      });
      collection.index('sku', { name: 'ix_inventory_production_lots_sku' });
    });
    await builder.createCollection('inventoryBatches', (collection) => {
      collection.optimisticLock('version');
      collection.string('id', { length: 64 }).primary().notNull();
      collection.string('batchNo', { length: 32 }).notNull();
      collection.string('productionLotId', { length: 64 }).notNull();
      collection.string('productionNo', { length: 128 }).notNull();
      collection.string('purchaseNo', { length: 128 }).notNull();
      collection.string('lineNo', { length: 128 }).notNull();
      collection.string('supplierShortName', { length: 128 }).notNull();
      collection.string('sku', { length: 128 }).notNull();
      collection.string('quantity', { length: 32 }).notNull();
      collection.string('fnsku', { length: 128 }).notNull().defaultTo('');
      collection.string('fbaId', { length: 128 }).notNull().defaultTo('');
      collection.string('sellerSku', { length: 128 }).notNull().defaultTo('');
      collection
        .string('warehouseId', { length: 64 })
        .nullable()
        .defaultTo(null);
      collection.string('cartonSpec', { length: 128 }).notNull().defaultTo('');
      collection
        .string('unitsPerCarton', { length: 9 })
        .notNull()
        .defaultTo('');
      collection.string('grossWeightKg', { length: 16 }).notNull().defaultTo('');
      collection.integer('version').notNull().defaultTo(1);
      collection.unique('batchNo', { name: 'uq_inventory_batches_batch_no' });
      collection.unique('productionLotId', {
        name: 'uq_inventory_batches_production_lot',
      });
      collection.index('productionNo', {
        name: 'ix_inventory_batches_production_no',
      });
      collection.foreignKey('productionLotId', {
        name: 'fk_inventory_batches_production_lot',
        references: { collection: 'inventoryProductionLots', fields: ['id'] },
        onDelete: 'restrict',
        onUpdate: 'restrict',
      });
    });
    await builder.createCollection('inventoryBatchCounters', (collection) => {
      collection.string('id', { length: 16 }).primary().notNull();
      collection.bigInt('value').notNull().defaultTo(0);
    });
    await query
      .insertInto('inventoryBatchCounters')
      .values({ id: 'BTX', value: 0 })
      .execute();
  },
  async down({ builder }) {
    // A batch references its production lot, so it goes first.
    await builder.dropCollection('inventoryBatches');
    await builder.dropCollection('inventoryBatchCounters');
    await builder.dropCollection('inventoryProductionLots');
  },
});

export default migration;
