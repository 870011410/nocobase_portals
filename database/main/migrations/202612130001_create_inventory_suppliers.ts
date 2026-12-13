import { defineMigration, type MigrationDefinition } from '@nocobase/db';

const migration: MigrationDefinition = defineMigration({
  name: '202612130001_create_inventory_suppliers',
  async up({ builder }) {
    await builder.createCollection('inventorySuppliers', (collection) => {
      collection.string('id', { length: 64 }).primary().notNull();
      collection.string('name', { length: 255 }).notNull();
      collection.string('code', { length: 64 }).notNull();
      collection.string('contact', { length: 100 }).notNull().defaultTo('');
      collection.string('phone', { length: 100 }).notNull().defaultTo('');
      collection
        .enum('status', { values: ['active', 'inactive'] })
        .notNull()
        .defaultTo('active');
      collection.unique('code', { name: 'uq_inventory_suppliers_code' });
      collection.index('status', { name: 'ix_inventory_suppliers_status' });
    });
  },
  async down({ builder }) {
    await builder.dropCollection('inventorySuppliers');
  },
});

export default migration;
