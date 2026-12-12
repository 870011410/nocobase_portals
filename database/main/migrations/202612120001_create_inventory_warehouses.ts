import { defineMigration, type MigrationDefinition } from '@nocobase/db';

const migration: MigrationDefinition = defineMigration({
  name: '202612120001_create_inventory_warehouses',
  async up({ builder }) {
    await builder.createCollection('inventoryWarehouses', (c) => {
      c.string('id', { length: 64 }).primary().notNull();
      c.string('code').notNull();
      c.string('name').notNull();
      c.string('address').notNull();
      c.string('manager').notNull();
      c.boolean('enabled').notNull().defaultTo(true);
      c.unique(['code']);
    });
  },
  async down({ builder }) {
    await builder.dropCollection('inventoryWarehouses');
  },
});

export default migration;
