import { randomUUID } from 'node:crypto';
import {
  DEFAULT_ADMIN_CREDENTIALS,
  signIn,
} from '@nocobase/app-plugin-authentication/testing';
import { portalAccess } from '@nocobase/app-plugin-multi-portal/client/routes';
import { portalCenterServiceToken } from '@nocobase/app-plugin-multi-portal/server';
import { selection } from '@nocobase/authorization/core';
import { databaseManagerToken } from '@nocobase/db';
import { createAppTest } from '@nocobase/app-testing/server';
import { expect } from 'vitest';
import {
  batchResource,
  productionLotResource,
} from '../../packages/app-portal-inventory/server/providers/batches.js';
import { warehouseResource } from '../../packages/app-portal-inventory/server/providers/warehouses.js';
import { createStandaloneServer } from '../../server/standalone.js';

const test = createAppTest({
  createServer: createStandaloneServer,
  config: {
    app: { publicOrigin: 'http://localhost' },
    auth: { secret: 'test-auth-secret-at-least-32-characters' },
  },
});

const key = () => Date.now() + '.' + randomUUID();
const write = (input: unknown, method = 'POST'): RequestInit => ({
  method,
  headers: {
    'content-type': 'application/json',
    origin: 'http://localhost',
    'Idempotency-Key': key(),
  },
  body: JSON.stringify(input),
});

const lotInput = {
  productionNo: ' PB-A ',
  purchaseNo: 'CG-A',
  lineNo: '020',
  supplierShortName: '甲厂',
  sku: 'SKU-A',
  quantity: '80',
};

async function prepare(
  app: Awaited<ReturnType<typeof createStandaloneServer>>,
) {
  const portal = app.container.resolve(portalCenterServiceToken);
  const idOfPortal = '@nocobase/app-portal-inventory';
  const installed = await portal.ensureInstalled(idOfPortal);
  await portal.withLifecycleLock(() =>
    app.container
      .resolve(databaseManagerToken)
      .connection()
      .transaction((tx) =>
        portal.setEnabled(
          idOfPortal,
          { enabled: true, revision: installed.revision },
          tx,
        ),
      ),
  );
}

const access = portalAccess('@nocobase/app-portal-inventory');

test('builds one batch per production lot, replays, and keeps the snapshot', async ({
  testApp,
  app,
}) => {
  await prepare(app);
  const admin = await signIn(testApp, DEFAULT_ADMIN_CREDENTIALS);
  const role = {
    key: 'batch-clerk',
    title: 'Batch clerk',
    grants: [
      { resource: access.resource, actions: [{ action: access.action }] },
      productionLotResource.reference().grant({
        view: { productionLots: 'allRecords' },
        create: { productionLots: 'allRecords' },
      }),
      batchResource.reference().grant({
        view: { batches: 'allRecords' },
        create: { batches: 'allRecords', productionLots: 'allRecords' },
        edit: { batches: 'allRecords' },
      }),
      warehouseResource
        .reference()
        .grant({ view: { warehouses: 'allRecords' } }),
    ],
  };
  expect(
    (await admin.fetch('/authorization/permissionSets', write(role))).status,
  ).toBe(201);
  const account = {
    name: 'Batch clerk',
    username: 'batchclerk',
    email: 'batchclerk@example.test',
    password: 'Inventory-Batch-Clerk-42!',
    roleScopes: { app: [role.key] },
  };
  expect((await admin.fetch('/users', write(account))).status).toBe(201);
  const clerk = await signIn(testApp, {
    username: account.username,
    password: account.password,
  });

  const lots = '/portals/inventory/productionLots';
  const created = await clerk.fetch(lots, write(lotInput));
  expect(created.status).toBe(201);
  const saved = await created.json();
  expect(saved.data).toMatchObject({ created: true });
  const lotId = saved.data.id as string;
  expect(lotId).toBeTruthy();

  // The same production number is refused; the other case is a different lot.
  expect((await clerk.fetch(lots, write(lotInput))).status).toBe(409);
  expect(
    (
      await clerk.fetch(
        lots,
        write({ ...lotInput, productionNo: 'pb-a', lineNo: '010' }),
      )
    ).status,
  ).toBe(201);

  const candidates = await clerk.fetch(lots + '?search=PB-A&pageSize=10');
  expect(candidates.status).toBe(200);
  const candidateRows = (await candidates.json()).data as Array<
    Record<string, unknown>
  >;
  expect(candidateRows.find((row) => row.id === lotId)).toMatchObject({
    productionNo: 'PB-A',
    lineNo: '020',
    quantity: '80',
    purchaseNo: 'CG-A',
    supplierShortName: '甲厂',
    sku: 'SKU-A',
  });

  const batches = '/portals/inventory/batches';
  const idempotency = key();
  const submit = (id: string): RequestInit => ({
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'http://localhost',
      'Idempotency-Key': idempotency,
    },
    body: JSON.stringify({ productionLotId: id }),
  });
  const built = await clerk.fetch(batches, submit(lotId));
  expect(built.status).toBe(201);
  const { data } = await built.json();
  expect(data.batch.batchNo).toMatch(/^BTX\d{8}000001$/);

  // Same key and values: the first result comes back, marked as a replay.
  const replay = await clerk.fetch(batches, submit(lotId));
  expect(replay.status).toBe(201);
  expect(replay.headers.get('Idempotency-Replayed')).toBe('true');
  expect((await replay.json()).data.batch).toEqual(data.batch);

  // A fresh attempt for the same production lot confirms the existing batch.
  const duplicate = await clerk.fetch(
    batches,
    write({ productionLotId: lotId }),
  );
  expect(duplicate.status).toBe(409);
  const duplicateBody = await duplicate.json();
  expect(duplicateBody.error.reason).toBe('INVENTORY_BATCH_EXISTS');
  // The refusal names the existing batch for someone who may open it.
  expect(duplicateBody.error.metadata).toEqual({
    batch: { id: data.batch.id, batchNo: data.batch.batchNo },
  });

  for (const query of [
    '?batchNo=' + encodeURIComponent(data.batch.batchNo),
    '?productionNo=PB-A',
    '?productionLotId=' + lotId,
  ]) {
    const found = await clerk.fetch(batches + query);
    expect(found.status).toBe(200);
    const body = await found.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({
      id: data.batch.id,
      productionNo: 'PB-A',
      purchaseNo: 'CG-A',
      lineNo: '020',
      supplierShortName: '甲厂',
      sku: 'SKU-A',
      quantity: '80',
    });
    expect(body.meta.nextCursor).toBeNull();
  }
  expect((await clerk.fetch(batches + '?productionNo=pb-a')).status).toBe(200);
  expect(
    (await (await clerk.fetch(batches + '?productionNo=pb-a')).json()).data,
  ).toEqual([]);

  const detail = await clerk.fetch(batches + '/' + data.batch.id);
  expect(detail.status).toBe(200);
  expect((await detail.json()).data).toMatchObject({
    batchNo: data.batch.batchNo,
    productionNo: 'PB-A',
    version: 1,
    fnsku: '',
    warehouseId: null,
    warehouse: null,
  });

  // Invalid maintenance values are refused as a whole, pointing at the field.
  const invalid = await clerk.fetch(batches + '/' + data.batch.id, {
    ...write({
      version: 1,
      fnsku: 'FN-1',
      cartonSpec: '40x30x20',
      unitsPerCarton: '0',
      grossWeightKg: '2.5',
    }),
    method: 'PATCH',
  });
  expect(invalid.status).toBe(400);
  const violations = (await invalid.json()).error.fieldViolations as Array<{
    field: string;
  }>;
  expect(violations.map((item) => item.field)).toEqual(
    expect.arrayContaining(['cartonSpec', 'unitsPerCarton']),
  );

  const warehouse = {
    code: 'WH-B01',
    name: 'Batch warehouse',
    address: '1 Batch Road',
    manager: 'Batch manager',
  };
  const createdWarehouse = await admin.fetch(
    '/portals/inventory/warehouses',
    write(warehouse),
  );
  const warehouseId = (await createdWarehouse.json()).data.id as string;
  const disabled = await admin.fetch(
    '/portals/inventory/warehouses/' + warehouseId,
    write({ enabled: false }, 'PATCH'),
  );
  expect(disabled.status).toBe(200);

  // A disabled warehouse stays visible for history but cannot be chosen again.
  expect(
    (
      await clerk.fetch(batches + '/' + data.batch.id, {
        ...write({ version: 1, warehouseId }),
        method: 'PATCH',
      })
    ).status,
  ).toBe(403);

  const edited = await clerk.fetch(batches + '/' + data.batch.id, {
    ...write({
      version: 1,
      fnsku: 'FN-1',
      fbaId: 'FB-1',
      sellerSku: 'S-1',
      cartonSpec: '40×30×20 cm',
      unitsPerCarton: '10',
      grossWeightKg: '2.5',
    }),
    method: 'PATCH',
  });
  expect(edited.status).toBe(200);
  expect((await edited.json()).data).toMatchObject({ version: 2 });
  expect(
    (await (await clerk.fetch(batches + '/' + data.batch.id)).json()).data,
  ).toMatchObject({
    fnsku: 'FN-1',
    cartonSpec: '40×30×20 cm',
    unitsPerCarton: '10',
    grossWeightKg: '2.5',
    version: 2,
  });

  // A stale version cannot write over the newer values.
  const stale = await clerk.fetch(batches + '/' + data.batch.id, {
    ...write({ version: 1, fnsku: 'FN-2' }),
    method: 'PATCH',
  });
  expect(stale.status).toBe(409);
  expect((await stale.json()).error.reason).toBe(
    'INVENTORY_BATCH_VERSION_CONFLICT',
  );

  // Clearing every maintenance value works too.
  const cleared = await clerk.fetch(batches + '/' + data.batch.id, {
    ...write({
      version: 2,
      fnsku: '',
      fbaId: null,
      sellerSku: '',
      cartonSpec: '',
      unitsPerCarton: '',
      grossWeightKg: '',
    }),
    method: 'PATCH',
  });
  expect(cleared.status).toBe(200);
  expect(
    (await (await clerk.fetch(batches + '/' + data.batch.id)).json()).data,
  ).toMatchObject({
    fnsku: '',
    fbaId: '',
    sellerSku: '',
    cartonSpec: '',
    unitsPerCarton: '',
    grossWeightKg: '',
    version: 3,
  });
});

test('lists only enabled warehouses as options and refuses the rest', async ({
  testApp,
  app,
}) => {
  await prepare(app);
  const admin = await signIn(testApp, DEFAULT_ADMIN_CREDENTIALS);
  const enabled = await admin.fetch(
    '/portals/inventory/warehouses',
    write({ code: 'WH-OPT1', name: 'Option one', address: 'A', manager: 'M' }),
  );
  expect(enabled.status).toBe(201);
  const two = await admin.fetch(
    '/portals/inventory/warehouses',
    write({ code: 'WH-OPT2', name: 'Option two', address: 'B', manager: 'M' }),
  );
  expect(two.status).toBe(201);
  const twoId = (await two.json()).data.id as string;
  await admin.fetch(
    '/portals/inventory/warehouses/' + twoId,
    write({ enabled: false }, 'PATCH'),
  );
  const options = await admin.fetch(
    '/portals/inventory/warehouses/options?search=WH-OPT',
  );
  expect(options.status).toBe(200);
  expect((await options.json()).data).toEqual([
    { id: (await enabled.json()).data.id, code: 'WH-OPT1', name: 'Option one' },
  ]);
});

test('candidates need both the view scope and the build scope', async ({
  testApp,
  app,
}) => {
  await prepare(app);
  const admin = await signIn(testApp, DEFAULT_ADMIN_CREDENTIALS);
  const lots = '/portals/inventory/productionLots';
  const createLot = async (productionNo: string, lineNo: string) => {
    const created = await admin.fetch(
      lots,
      write({ ...lotInput, productionNo, lineNo }),
    );
    expect(created.status).toBe(201);
    return (await created.json()).data.id as string;
  };
  // One source may be read, one may be built from, one may be both.
  const readableId = await createLot('PB-C', '020');
  const buildableId = await createLot('PB-D', '010');
  const bothId = await createLot('PB-C2', '030');

  const role = {
    key: 'batch-limited',
    title: 'Batch limited',
    grants: [
      { resource: access.resource, actions: [{ action: access.action }] },
      productionLotResource.reference().grant({
        view: { productionLots: selection.records([readableId, bothId]) },
      }),
      batchResource.reference().grant({
        view: { batches: 'allRecords' },
        create: {
          batches: 'allRecords',
          productionLots: selection.records([buildableId, bothId]),
        },
      }),
    ],
  };
  expect(
    (await admin.fetch('/authorization/permissionSets', write(role))).status,
  ).toBe(201);
  const account = {
    name: 'Batch limited',
    username: 'batchlimited',
    email: 'batchlimited@example.test',
    password: 'Inventory-Batch-Limited-42!',
    roleScopes: { app: [role.key] },
  };
  expect((await admin.fetch('/users', write(account))).status).toBe(201);
  const limited = await signIn(testApp, {
    username: account.username,
    password: account.password,
  });

  // Only the intersection of both scopes is offered.
  const candidates = await limited.fetch(lots);
  expect(candidates.status).toBe(200);
  expect((await candidates.json()).data).toEqual([
    expect.objectContaining({ id: bothId }),
  ]);

  // A source the person can read but may not build from is refused.
  const refused = await limited.fetch(
    '/portals/inventory/batches',
    write({ productionLotId: readableId }),
  );
  expect(refused.status).toBe(403);
  expect((await refused.json()).error.reason).toBe(
    'INVENTORY_PRODUCTION_LOT_OUT_OF_SCOPE',
  );

  // A source this person may build from but not read is not disclosed.
  const hidden = await limited.fetch(
    '/portals/inventory/batches',
    write({ productionLotId: buildableId }),
  );
  expect(hidden.status).toBe(404);

  // The shared source builds, and its snapshot stays readable without any
  // production-lot view: the batch itself carries the purchase trace.
  const allowed = await limited.fetch(
    '/portals/inventory/batches',
    write({ productionLotId: bothId }),
  );
  expect(allowed.status).toBe(201);
  const builtId = (await allowed.json()).data.batch.id as string;

  const snapshotOnly = {
    key: 'batch-snapshot-reader',
    title: 'Batch snapshot reader',
    grants: [
      { resource: access.resource, actions: [{ action: access.action }] },
      batchResource.reference().grant({ view: { batches: 'allRecords' } }),
    ],
  };
  expect(
    (await admin.fetch('/authorization/permissionSets', write(snapshotOnly)))
      .status,
  ).toBe(201);
  const snapshotAccount = {
    name: 'Batch snapshot reader',
    username: 'batchsnapshot',
    email: 'batchsnapshot@example.test',
    password: 'Inventory-Batch-Snapshot-42!',
    roleScopes: { app: [snapshotOnly.key] },
  };
  expect((await admin.fetch('/users', write(snapshotAccount))).status).toBe(
    201,
  );
  const recorder = await signIn(testApp, {
    username: snapshotAccount.username,
    password: snapshotAccount.password,
  });
  const detail = await recorder.fetch('/portals/inventory/batches/' + builtId);
  expect(detail.status).toBe(200);
  expect((await detail.json()).data).toMatchObject({
    productionNo: 'PB-C2',
    purchaseNo: lotInput.purchaseNo,
    lineNo: '030',
    sku: lotInput.sku,
    quantity: lotInput.quantity,
  });

  // Without the batch view action the list itself is refused.
  const reader = {
    key: 'batch-reader-none',
    title: 'No batch access',
    grants: [
      { resource: access.resource, actions: [{ action: access.action }] },
    ],
  };
  expect(
    (await admin.fetch('/authorization/permissionSets', write(reader))).status,
  ).toBe(201);
  const none = {
    name: 'No batch access',
    username: 'nobatchaccess',
    email: 'nobatchaccess@example.test',
    password: 'Inventory-Batch-None-42!',
    roleScopes: { app: [reader.key] },
  };
  expect((await admin.fetch('/users', write(none))).status).toBe(201);
  const denied = await signIn(testApp, {
    username: none.username,
    password: none.password,
  });
  expect((await denied.fetch('/portals/inventory/batches')).status).toBe(403);
});

test('serializes concurrent builds and never repeats a batch number', async ({
  testApp,
  app,
}) => {
  await prepare(app);
  const admin = await signIn(testApp, DEFAULT_ADMIN_CREDENTIALS);
  const lots = '/portals/inventory/productionLots';
  const first = await admin.fetch(
    lots,
    write({ ...lotInput, productionNo: 'PB-E' }),
  );
  expect(first.status).toBe(201);
  const firstId = (await first.json()).data.id as string;
  const second = await admin.fetch(
    lots,
    write({ ...lotInput, productionNo: 'PB-F' }),
  );
  expect(second.status).toBe(201);
  const secondId = (await second.json()).data.id as string;

  const build = (id: string): RequestInit => write({ productionLotId: id });
  const [one, two] = await Promise.all([
    admin.fetch('/portals/inventory/batches', build(firstId)),
    admin.fetch('/portals/inventory/batches', build(secondId)),
  ]);
  expect(one.status).toBe(201);
  expect(two.status).toBe(201);
  const nos = [
    (await one.json()).data.batch.batchNo,
    (await two.json()).data.batch.batchNo,
  ];
  expect(new Set(nos).size).toBe(2);

  // Two different keys for one untouched production lot: exactly one batch is written.
  const third = await admin.fetch(
    lots,
    write({ ...lotInput, productionNo: 'PB-G', lineNo: '030' }),
  );
  expect(third.status).toBe(201);
  const thirdId = (await third.json()).data.id as string;
  const [winner, loser] = await Promise.all([
    admin.fetch('/portals/inventory/batches', build(thirdId)),
    admin.fetch('/portals/inventory/batches', build(thirdId)),
  ]);
  expect([winner.status, loser.status].sort()).toEqual([201, 409]);
  const found = await admin.fetch(
    '/portals/inventory/batches?productionLotId=' + thirdId,
  );
  expect((await found.json()).data).toHaveLength(1);
});

test('saves other values while the stored warehouse is disabled or hidden', async ({
  testApp,
  app,
}) => {
  await prepare(app);
  const admin = await signIn(testApp, DEFAULT_ADMIN_CREDENTIALS);
  const lots = '/portals/inventory/productionLots';
  const created = await admin.fetch(
    lots,
    write({ ...lotInput, productionNo: 'PB-W1', lineNo: '070' }),
  );
  expect(created.status).toBe(201);
  const lotId = (await created.json()).data.id as string;
  const built = await admin.fetch(
    '/portals/inventory/batches',
    write({ productionLotId: lotId }),
  );
  expect(built.status).toBe(201);
  const batchId = (await built.json()).data.batch.id as string;

  const createWarehouse = async (code: string) => {
    const response = await admin.fetch(
      '/portals/inventory/warehouses',
      write({ code, name: code, address: 'A', manager: 'M' }),
    );
    expect(response.status).toBe(201);
    return (await response.json()).data.id as string;
  };
  const storedWarehouseId = await createWarehouse('WH-W1');
  const otherWarehouseId = await createWarehouse('WH-W2');
  const assigned = await admin.fetch('/portals/inventory/batches/' + batchId, {
    ...write({ version: 1, warehouseId: storedWarehouseId }),
    method: 'PATCH',
  });
  expect(assigned.status).toBe(200);
  expect(
    (
      await admin.fetch('/portals/inventory/warehouses/' + storedWarehouseId, {
        ...write({ enabled: false }),
        method: 'PATCH',
      })
    ).status,
  ).toBe(200);

  // A maintainer without warehouse access keeps the reference it cannot see.
  const role = {
    key: 'batch-maintainer',
    title: 'Batch maintainer',
    grants: [
      { resource: access.resource, actions: [{ action: access.action }] },
      batchResource.reference().grant({
        view: { batches: 'allRecords' },
        edit: { batches: 'allRecords' },
      }),
    ],
  };
  expect(
    (await admin.fetch('/authorization/permissionSets', write(role))).status,
  ).toBe(201);
  const account = {
    name: 'Batch maintainer',
    username: 'batchmaintainer',
    email: 'batchmaintainer@example.test',
    password: 'Inventory-Batch-Maintainer-42!',
    roleScopes: { app: [role.key] },
  };
  expect((await admin.fetch('/users', write(account))).status).toBe(201);
  const maintainer = await signIn(testApp, {
    username: account.username,
    password: account.password,
  });

  // Sending the unchanged reference back must not need warehouse access.
  const hiddenReference = await maintainer.fetch(
    '/portals/inventory/batches/' + batchId,
    {
      ...write({
        version: 2,
        fnsku: 'FN-HIDDEN',
        warehouseId: storedWarehouseId,
      }),
      method: 'PATCH',
    },
  );
  expect(hiddenReference.status).toBe(200);
  const hiddenDetail = await maintainer.fetch(
    '/portals/inventory/batches/' + batchId,
  );
  expect(hiddenDetail.status).toBe(200);
  expect((await hiddenDetail.json()).data).toMatchObject({
    fnsku: 'FN-HIDDEN',
    warehouseId: storedWarehouseId,
    warehouse: null,
  });

  // The same reference, disabled since, is still shown as unavailable to a viewer.
  const disabledReference = await admin.fetch(
    '/portals/inventory/batches/' + batchId,
    {
      ...write({
        version: 3,
        fbaId: 'FB-DISABLED',
        warehouseId: storedWarehouseId,
      }),
      method: 'PATCH',
    },
  );
  expect(disabledReference.status).toBe(200);
  const adminDetail = await admin.fetch(
    '/portals/inventory/batches/' + batchId,
  );
  expect((await adminDetail.json()).data).toMatchObject({
    fbaId: 'FB-DISABLED',
    warehouse: { id: storedWarehouseId, enabled: false },
  });

  // Choosing another warehouse still needs warehouse access.
  const changed = await maintainer.fetch(
    '/portals/inventory/batches/' + batchId,
    {
      ...write({ version: 4, warehouseId: otherWarehouseId }),
      method: 'PATCH',
    },
  );
  expect(changed.status).toBe(403);
});
