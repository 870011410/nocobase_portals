import path from 'node:path';
import { describeMigration } from '@nocobase/app-testing/server';
import { expect } from 'vitest';

describeMigration('202612130001_create_inventory_suppliers', {
  sources: [
    {
      packageName: 'inventory-test',
      directory: path.resolve(
        import.meta.dirname,
        '../../database/main/migrations',
      ),
    },
  ],
  up: async ({ connection, expectCollection }) => {
    const collection = await expectCollection('inventorySuppliers').toExist();
    expect(collection.primaryKey).toEqual(['id']);
    await connection.query
      .insertInto('inventorySuppliers')
      .values({ id: 'first', name: 'First', code: 'CODE' })
      .execute();
    await expect(
      connection.query
        .insertInto('inventorySuppliers')
        .values({ id: 'second', name: 'Second', code: 'CODE' })
        .execute(),
    ).rejects.toThrow();
  },
  down: async ({ expectCollection }) => {
    await expectCollection('inventorySuppliers').not.toExist();
  },
});
