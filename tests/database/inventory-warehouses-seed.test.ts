import path from 'node:path';
import { createDatabaseTest } from '@nocobase/app-testing/server';
import type { SeedContext } from '@nocobase/db';
import { expect } from 'vitest';
import seed from '../../database/main/seeds/202612220002_sample_inventory_warehouses.js';

const test = createDatabaseTest({
  migrations: [
    {
      packageName: 'inventory-warehouse-test',
      directory: path.resolve(
        import.meta.dirname,
        '../../database/main/migrations',
      ),
    },
  ],
});

test('warehouse sample data is repeatable and covers the required states', async ({
  connection,
}) => {
  // The seed only reaches for `repository`; the other context members are not used.
  const context = {
    repository: (name: string) => connection.repository(name),
  } as unknown as SeedContext;
  await seed.run(context);
  await seed.run(context);

  const rows = await connection.query
    .selectFrom('inventoryWarehouses')
    .select([
      'id',
      'code',
      'status',
      'enabled',
      'easyWarehouseCode',
      'type',
      'region',
      'enableWms',
      'syncInventory',
      'externalPartner',
      'thirdParty',
      'frontWarehouse',
      'fixedBatch',
      'addressName',
    ])
    .execute();
  expect(rows).toHaveLength(24);
  expect(new Set(rows.map((row) => row.status))).toEqual(
    new Set(['draft', 'official']),
  );
  expect(new Set(rows.map((row) => Boolean(row.enabled)))).toEqual(
    new Set([true, false]),
  );
  expect(
    new Set(rows.map((row) => String(row.easyWarehouseCode ?? '') === '')),
  ).toEqual(new Set([true, false]));
  expect(new Set(rows.map((row) => row.type)).size).toBe(5);
  expect(new Set(rows.map((row) => row.region)).size).toBe(12);
  expect(new Set(rows.map((row) => Boolean(row.enableWms)))).toEqual(
    new Set([true, false]),
  );
  expect(new Set(rows.map((row) => Boolean(row.syncInventory)))).toEqual(
    new Set([true, false]),
  );
  expect(new Set(rows.map((row) => Boolean(row.externalPartner)))).toEqual(
    new Set([true, false]),
  );
  expect(new Set(rows.map((row) => Boolean(row.thirdParty)))).toEqual(
    new Set([true, false]),
  );
  expect(new Set(rows.map((row) => Boolean(row.frontWarehouse)))).toEqual(
    new Set([true, false]),
  );
  expect(new Set(rows.map((row) => Boolean(row.fixedBatch)))).toEqual(
    new Set([true, false]),
  );
  expect(rows.some((row) => !row.addressName)).toBe(false);
  expect(
    rows.find((row) => row.id === '30000000-0000-4000-8000-000000000001'),
  ).toMatchObject({ code: 'WH-01', status: 'draft' });
});
