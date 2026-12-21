import { defineMigration, type MigrationDefinition } from '@nocobase/db';

/**
 * Extends the existing warehouse table to the fields the warehouse pages show.
 *
 * Legacy `address` / `manager` values move into `detailAddress` / `contact` so older records stay visible in the new
 * detail page, and legacy rows become official records. `down` restores the legacy columns and drops everything this
 * migration added. The earlier `202612120001_create_inventory_warehouses` migration is left untouched.
 */

/** Fields added on top of the original table, in the order `down` removes them. */
const addedFields = [
  'status',
  'company',
  'factory',
  'type',
  'region',
  'timezone',
  'country',
  'purposeTransit',
  'pendingInventory',
  'purposeCode',
  'fixedBatch',
  'fixedBatchCode',
  'physicalWarehouse',
  'enableWms',
  'wmsWarehouse',
  'easyWarehouseCode',
  'syncInventory',
  'externalPartner',
  'thirdParty',
  'frontWarehouse',
  'addressName',
  'contact',
  'mobile',
  'phone',
  'email',
  'postalCode',
  'province',
  'detailAddress',
  'createdAt',
  'createdBy',
  'updatedAt',
  'updatedBy',
] as const;

const migration: MigrationDefinition = defineMigration({
  name: '202612220001_extend_inventory_warehouses',
  async up({ builder, query }) {
    await builder.alterCollection('inventoryWarehouses', (c) => {
      c.enum('status', { values: ['draft', 'official'] })
        .notNull()
        .defaultTo('draft');
      c.string('company', { length: 200 }).notNull().defaultTo('');
      c.string('factory', { length: 200 }).notNull().defaultTo('');
      c.string('type', { length: 100 }).notNull().defaultTo('');
      c.string('region', { length: 100 }).notNull().defaultTo('');
      c.string('timezone', { length: 100 }).notNull().defaultTo('');
      c.string('country', { length: 100 }).notNull().defaultTo('');
      c.string('purposeTransit', { length: 200 }).notNull().defaultTo('');
      c.string('pendingInventory', { length: 200 }).notNull().defaultTo('');
      c.string('purposeCode', { length: 100 }).notNull().defaultTo('');
      c.boolean('fixedBatch').notNull().defaultTo(false);
      c.string('fixedBatchCode', { length: 100 }).notNull().defaultTo('');
      c.string('physicalWarehouse', { length: 200 }).notNull().defaultTo('');
      c.boolean('enableWms').notNull().defaultTo(false);
      c.string('wmsWarehouse', { length: 200 }).notNull().defaultTo('');
      c.string('easyWarehouseCode', { length: 100 }).notNull().defaultTo('');
      c.boolean('syncInventory').notNull().defaultTo(false);
      c.boolean('externalPartner').notNull().defaultTo(false);
      c.boolean('thirdParty').notNull().defaultTo(false);
      c.boolean('frontWarehouse').notNull().defaultTo(false);
      c.string('addressName', { length: 255 }).notNull().defaultTo('');
      c.string('contact', { length: 100 }).notNull().defaultTo('');
      c.string('mobile', { length: 50 }).notNull().defaultTo('');
      c.string('phone', { length: 50 }).notNull().defaultTo('');
      c.string('email', { length: 255 }).notNull().defaultTo('');
      c.string('postalCode', { length: 30 }).notNull().defaultTo('');
      c.string('province', { length: 100 }).notNull().defaultTo('');
      c.string('detailAddress', { length: 500 }).notNull().defaultTo('');
      c.datetimeTz('createdAt').nullable();
      c.string('createdBy', { length: 100 }).notNull().defaultTo('');
      c.datetimeTz('updatedAt').nullable();
      c.string('updatedBy', { length: 100 }).notNull().defaultTo('');
    });

    // The table holds only the warehouses created by the earlier stub page, so walking them is bounded.
    const legacy = await query
      .selectFrom('inventoryWarehouses')
      .select(['id', 'address', 'manager'])
      .execute();
    const migratedAt = new Date().toISOString();
    for (const row of legacy) {
      await query
        .updateTable('inventoryWarehouses')
        .where('id', '=', String(row.id))
        .set({
          status: 'official',
          detailAddress: typeof row.address === 'string' ? row.address : '',
          contact: typeof row.manager === 'string' ? row.manager : '',
          createdAt: migratedAt,
          updatedAt: migratedAt,
        })
        .execute();
    }

    await builder.alterCollection('inventoryWarehouses', (c) => {
      c.dropFields('address', 'manager');
    });
  },
  async down({ builder, query }) {
    await builder.alterCollection('inventoryWarehouses', (c) => {
      c.string('address', { length: 255 }).notNull().defaultTo('');
      c.string('manager', { length: 255 }).notNull().defaultTo('');
    });

    const rows = await query
      .selectFrom('inventoryWarehouses')
      .select(['id', 'detailAddress', 'contact'])
      .execute();
    for (const row of rows) {
      await query
        .updateTable('inventoryWarehouses')
        .where('id', '=', String(row.id))
        .set({
          address:
            typeof row.detailAddress === 'string' ? row.detailAddress : '',
          manager: typeof row.contact === 'string' ? row.contact : '',
        })
        .execute();
    }

    await builder.alterCollection('inventoryWarehouses', (c) => {
      c.dropFields(...addedFields);
    });
  },
});

export default migration;
