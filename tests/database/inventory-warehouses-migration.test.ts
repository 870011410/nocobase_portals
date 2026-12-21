import path from 'node:path';
import { describeMigration } from '@nocobase/app-testing/server';
import { expect } from 'vitest';

const sources = [
  {
    packageName: 'inventory-warehouse-test',
    directory: path.resolve(
      import.meta.dirname,
      '../../database/main/migrations',
    ),
  },
];

describeMigration('202612210001_extend_inventory_warehouses', {
  sources,
  // A stub warehouse written the way the previous model stored it.
  before: async ({ connection }) => {
    await connection.query
      .insertInto('inventoryWarehouses')
      .values({
        id: 'legacy-0001',
        code: 'LEGACY-1',
        name: 'Legacy warehouse',
        address: 'Old address 1',
        manager: 'Old manager',
      })
      .execute();
  },
  up: async ({ connection, expectCollection }) => {
    const collection = expectCollection('inventoryWarehouses');
    await collection.toHaveField('detailAddress');
    await collection.toHaveField('status');
    await collection.toHaveField('enableWms');
    await collection.toHaveField('addressName');
    await collection.not.toHaveField('address');
    await collection.not.toHaveField('manager');
    const row = await connection.query
      .selectFrom('inventoryWarehouses')
      .select(['id', 'code', 'name', 'status', 'detailAddress', 'contact'])
      .where('id', '=', 'legacy-0001')
      .executeTakeFirst();
    expect(row).toMatchObject({
      id: 'legacy-0001',
      code: 'LEGACY-1',
      name: 'Legacy warehouse',
      status: 'official',
      detailAddress: 'Old address 1',
      contact: 'Old manager',
    });
  },
  down: async ({ connection, expectCollection }) => {
    const collection = expectCollection('inventoryWarehouses');
    await collection.toHaveField('address');
    await collection.toHaveField('manager');
    await collection.not.toHaveField('detailAddress');
    await collection.not.toHaveField('status');
    const row = await connection.query
      .selectFrom('inventoryWarehouses')
      .select(['id', 'address', 'manager'])
      .where('id', '=', 'legacy-0001')
      .executeTakeFirst();
    expect(row).toMatchObject({
      address: 'Old address 1',
      manager: 'Old manager',
    });
  },
});
