import path from 'node:path';
import { describeMigration } from '@nocobase/app-testing/server';
import { expect } from 'vitest';

describeMigration('202612220001_extend_inventory_warehouses', {
  sources: [
    {
      packageName: 'inventory-warehouse-test',
      directory: path.resolve(
        import.meta.dirname,
        '../../database/main/migrations',
      ),
    },
  ],
  // A warehouse written the way the earlier page stored it.
  before: async ({ connection }) => {
    await connection.query
      .insertInto('inventoryWarehouses')
      .values({
        id: 'legacy-0001',
        code: 'LEGACY-1',
        name: 'Legacy warehouse',
        address: 'Old address 1',
        manager: 'Old manager',
        enabled: false,
      })
      .execute();
  },
  up: async ({ connection, expectCollection }) => {
    const collection = expectCollection('inventoryWarehouses');
    for (const field of [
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
    ]) {
      await collection.toHaveField(field);
    }
    await collection.not.toHaveField('address');
    await collection.not.toHaveField('manager');
    const row = await connection.query
      .selectFrom('inventoryWarehouses')
      .select([
        'id',
        'code',
        'name',
        'status',
        'detailAddress',
        'contact',
        'enabled',
        'createdAt',
        'updatedAt',
      ])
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
    expect(Boolean(row?.enabled)).toBe(false);
    expect(row?.createdAt).toBeTruthy();
    expect(row?.updatedAt).toBeTruthy();
  },
  down: async ({ connection, expectCollection }) => {
    const collection = expectCollection('inventoryWarehouses');
    await collection.toHaveField('address');
    await collection.toHaveField('manager');
    await collection.not.toHaveField('status');
    await collection.not.toHaveField('detailAddress');
    await collection.not.toHaveField('contact');
    await collection.not.toHaveField('createdAt');
    const row = await connection.query
      .selectFrom('inventoryWarehouses')
      .select(['id', 'address', 'manager', 'code'])
      .where('id', '=', 'legacy-0001')
      .executeTakeFirst();
    expect(row).toMatchObject({
      id: 'legacy-0001',
      code: 'LEGACY-1',
      address: 'Old address 1',
      manager: 'Old manager',
    });
  },
});
