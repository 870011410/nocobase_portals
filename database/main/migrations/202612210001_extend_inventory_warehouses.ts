import { defineMigration, type MigrationDefinition } from '@nocobase/db';

/**
 * Turn the PM-26 warehouse stub into the full warehouse management model.
 *
 * Legacy `address`/`manager` are carried into `detailAddress`/`contact`, legacy rows become `official`, and only then
 * are the old columns dropped. `down` restores both legacy columns and drops everything this migration added.
 */
const migration: MigrationDefinition = defineMigration({
  name: '202612210001_extend_inventory_warehouses',
  async up({ builder, query }) {
    await builder.alterCollection('inventoryWarehouses', (c) => {
      c.enum('status', { values: ['draft', 'official'] })
        .notNull()
        .defaultTo('draft');
      c.string('warehouseCode', { length: 64 }).notNull().defaultTo('');
      c.string('company', { length: 100 }).notNull().defaultTo('');
      c.string('factory', { length: 100 }).notNull().defaultTo('');
      c.string('type', { length: 50 }).notNull().defaultTo('');
      c.string('region', { length: 50 }).notNull().defaultTo('');
      c.string('timezone', { length: 64 }).notNull().defaultTo('');
      c.string('country', { length: 50 }).notNull().defaultTo('');
      c.string('purposeTransit', { length: 100 }).notNull().defaultTo('');
      c.string('pendingInventory', { length: 100 }).notNull().defaultTo('');
      c.string('purposeCode', { length: 100 }).notNull().defaultTo('');
      c.boolean('fixedBatch').notNull().defaultTo(false);
      c.string('fixedBatchCode', { length: 100 }).notNull().defaultTo('');
      c.string('physicalWarehouse', { length: 100 }).notNull().defaultTo('');
      c.boolean('enableWms').notNull().defaultTo(false);
      c.string('wmsWarehouse', { length: 100 }).notNull().defaultTo('');
      c.boolean('syncInventory').notNull().defaultTo(false);
      c.boolean('externalPartner').notNull().defaultTo(false);
      c.boolean('thirdParty').notNull().defaultTo(false);
      c.boolean('frontWarehouse').notNull().defaultTo(false);
      c.string('addressName', { length: 255 }).notNull().defaultTo('');
      c.string('contact', { length: 100 }).notNull().defaultTo('');
      c.string('mobile', { length: 50 }).notNull().defaultTo('');
      c.string('phone', { length: 50 }).notNull().defaultTo('');
      c.string('email', { length: 255 }).notNull().defaultTo('');
      c.string('postalCode', { length: 20 }).notNull().defaultTo('');
      c.string('province', { length: 100 }).notNull().defaultTo('');
      c.string('detailAddress', { length: 500 }).notNull().defaultTo('');
      c.datetimeTz('createdAt').nullable();
      c.string('createdBy', { length: 100 }).notNull().defaultTo('');
      c.datetimeTz('updatedAt').nullable();
      c.string('updatedBy', { length: 100 }).notNull().defaultTo('');
    });

    // The table only holds the small set of stub warehouses created before this migration, so a bounded walk is fine.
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
      c.dropFields(
        'status',
        'warehouseCode',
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
      );
    });
  },
});

export default migration;
