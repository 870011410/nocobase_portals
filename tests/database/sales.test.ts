import path from 'node:path';
import { describeMigration } from '@nocobase/app-testing/server';
import { expect } from 'vitest';

describeMigration('202612100001_create_sales_portal', {
  sources: [
    {
      packageName: 'sales-test',
      directory: path.resolve(
        import.meta.dirname,
        '../../database/main/migrations',
      ),
    },
  ],
  up: async ({ connection, expectCollection }) => {
    for (const name of [
      'salesCustomers',
      'salesOpportunities',
      'salesFollowUps',
    ]) {
      const collection = await expectCollection(name).toExist();
      expect(collection.primaryKey).toEqual(['id']);
    }
    await expect(
      connection.query
        .insertInto('salesOpportunities')
        .values({
          id: 'opportunity',
          title: 'Orphan opportunity',
          customerId: 'missing',
        })
        .execute(),
    ).rejects.toThrow();
  },
  down: async ({ expectCollection }) => {
    for (const name of [
      'salesFollowUps',
      'salesOpportunities',
      'salesCustomers',
    ]) {
      await expectCollection(name).not.toExist();
    }
  },
});
