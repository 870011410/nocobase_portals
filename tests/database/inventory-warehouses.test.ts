import path from 'node:path';
import { describeMigration } from '@nocobase/app-testing/server';
import { expect } from 'vitest';

describeMigration('202612200001_extend_inventory_warehouses', {
  sources: [
    {
      packageName: 'inventory-test',
      directory: path.resolve(
        import.meta.dirname,
        '../../database/main/migrations',
      ),
    },
  ],
  before: async ({ connection }) => {
    // A row written before the migration must keep its data and receive a creation time.
    await connection.query
      .insertInto('inventoryWarehouses')
      .values({
        id: 'pre-existing',
        code: 'WH-OLD',
        name: 'Old warehouse',
        address: 'Old address',
        manager: 'Old manager',
      })
      .execute();
  },
  up: async ({ connection, expectCollection }) => {
    const collection = await expectCollection('inventoryWarehouses').toExist();
    await expectCollection('inventoryWarehouses').toHaveField('status', {
      nullable: false,
    });
    for (const field of [
      'yicangCode',
      'company',
      'factory',
      'type',
      'area',
      'wmsEnabled',
      'syncToYicang',
      'yicangExternalPartner',
      'yicangThirdParty',
      'createdAt',
    ])
      expect(Object.keys(collection.fields)).toContain(field);
    await expectCollection('inventoryWarehouses').toHaveIndex(['status']);
    const [row] = await connection.query
      .selectFrom('inventoryWarehouses')
      .selectAll()
      .where('id', '=', 'pre-existing')
      .execute();
    expect(row).toMatchObject({ status: 'draft', yicangCode: '' });
    expect(row?.createdAt).toBeTruthy();
  },
  down: async ({ expectCollection }) => {
    await expectCollection('inventoryWarehouses').not.toHaveField('status');
    await expectCollection('inventoryWarehouses').not.toHaveField('createdAt');
    await expectCollection('inventoryWarehouses').not.toHaveIndex(['status']);
  },
});
