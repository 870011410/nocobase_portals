import path from 'node:path';
import { createDatabaseTest } from '@nocobase/app-testing/server';
import type { SeedContext } from '@nocobase/db';
import { expect } from 'vitest';
import seed from '../../database/main/seeds/202612210002_sample_inventory_warehouses';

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
    .select(['id', 'code', 'status', 'warehouseCode', 'company', 'type'])
    .execute();
  expect(rows).toHaveLength(24);
  expect(rows.some((row) => row.status === 'draft')).toBe(true);
  expect(rows.some((row) => row.status === 'official')).toBe(true);
  expect(rows.some((row) => row.warehouseCode === '')).toBe(true);
  expect(rows.some((row) => row.warehouseCode !== '')).toBe(true);
  expect(new Set(rows.map((row) => row.type)).size).toBeGreaterThan(1);
  expect(
    rows.find((row) => row.id === '30000000-0000-4000-8000-000000000001'),
  ).toMatchObject({ code: 'WH-01', status: 'official' });
});
