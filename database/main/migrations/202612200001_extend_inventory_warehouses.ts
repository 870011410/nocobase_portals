import { defineMigration, type MigrationDefinition } from '@nocobase/db';

/**
 * Extends the inventory warehouse record with the fields the warehouse management list shows.
 *
 * `createdAt` is added nullable and backfilled with the migration time in the same step, so rows created
 * before this migration keep one stable creation time instead of reading as empty.
 */
const migration: MigrationDefinition = defineMigration({
  name: '202612200001_extend_inventory_warehouses',
  async up(context) {
    const { builder } = context;
    await builder.alterCollection('inventoryWarehouses', (collection) => {
      collection
        .enum('status', { values: ['draft', 'official'] })
        .notNull()
        .defaultTo('draft');
      collection.string('yicangCode', { length: 64 }).notNull().defaultTo('');
      collection.string('company', { length: 255 }).notNull().defaultTo('');
      collection.string('factory', { length: 255 }).notNull().defaultTo('');
      collection.string('type', { length: 100 }).notNull().defaultTo('');
      collection.string('area', { length: 100 }).notNull().defaultTo('');
      collection.boolean('wmsEnabled').notNull().defaultTo(false);
      collection.boolean('syncToYicang').notNull().defaultTo(false);
      collection.boolean('yicangExternalPartner').notNull().defaultTo(false);
      collection.boolean('yicangThirdParty').notNull().defaultTo(false);
      collection.datetimeTz('createdAt').nullable();
      collection.index('status', { name: 'ix_inventory_warehouses_status' });
      collection.index('type', { name: 'ix_inventory_warehouses_type' });
      collection.index('area', { name: 'ix_inventory_warehouses_area' });
    });
    // The Collection is read through its own naming and field types, which a raw UPDATE would bypass.
    await context.repository('inventoryWarehouses').updateMany({
      all: true,
      values: { createdAt: new Date() },
    });
  },
  async down({ builder }) {
    await builder.alterCollection('inventoryWarehouses', (collection) => {
      collection.dropField('status');
      collection.dropField('yicangCode');
      collection.dropField('company');
      collection.dropField('factory');
      collection.dropField('type');
      collection.dropField('area');
      collection.dropField('wmsEnabled');
      collection.dropField('syncToYicang');
      collection.dropField('yicangExternalPartner');
      collection.dropField('yicangThirdParty');
      collection.dropField('createdAt');
    });
  },
});

export default migration;
