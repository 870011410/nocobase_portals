import path from 'node:path';
import { createDatabaseTest } from '@nocobase/app-testing/server';
import { expect } from 'vitest';
import sampleWarehouses from '../../database/main/seeds/202612200002_sample_inventory_warehouses.js';

const directory = path.resolve(
  import.meta.dirname,
  '../../database/main/migrations',
);
const test = createDatabaseTest({
  migrations: [{ packageName: 'inventory-test', directory }],
});

test('writes 24 warehouses and repeats without adding a second copy', async ({
  connection,
}) => {
  const warehouses = connection.repository('inventoryWarehouses');
  // A sample seed is not run by the ordinary seeder, so the test loads it the way `db sample` does.
  const context = {
    repository: (name: string) => connection.repository(name),
    query: connection.query,
    connection,
  } as never;
  await sampleWarehouses.run(context);
  expect(await warehouses.count()).toBe(24);
  // Running the sample again is the upgrade path for an installation that already has it.
  await sampleWarehouses.run(context);
  expect(await warehouses.count()).toBe(24);
});
