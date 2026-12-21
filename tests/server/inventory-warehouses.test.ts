import { randomUUID } from 'node:crypto';
import {
  DEFAULT_ADMIN_CREDENTIALS,
  signIn,
} from '@nocobase/app-plugin-authentication/testing';
import { portalAccess } from '@nocobase/app-plugin-multi-portal/client/routes';
import { portalCenterServiceToken } from '@nocobase/app-plugin-multi-portal/server';
import { selection } from '@nocobase/authorization/core';
import { buildFilter } from '@nocobase/repository-input';
import { databaseManagerToken } from '@nocobase/db';
import { createAppTest } from '@nocobase/app-testing/server';
import { expect } from 'vitest';
import { warehouseResource } from '../../packages/app-portal-inventory/server/providers/warehouses.js';
import { createStandaloneServer } from '../../server/standalone.js';

const test = createAppTest({
  createServer: createStandaloneServer,
  config: {
    app: { publicOrigin: 'http://localhost' },
    auth: { secret: 'test-auth-secret-at-least-32-characters' },
  },
});

const write = (input: unknown, method = 'POST'): RequestInit => ({
  method,
  headers: {
    'content-type': 'application/json',
    origin: 'http://localhost',
    'Idempotency-Key': Date.now() + '.' + randomUUID(),
  },
  body: JSON.stringify(input),
});

const warehouseInput = (overrides: Record<string, unknown> = {}) => ({
  name: 'North warehouse',
  code: 'WH-N01',
  company: '福州东西',
  factory: '福州东西',
  type: '供应商仓',
  region: 'CN',
  timezone: 'Asia/Shanghai',
  country: '中国',
  enabled: true,
  purposeTransit: '默认在途仓',
  pendingInventory: '默认待处理仓',
  purposeCode: 'PUR-001',
  fixedBatch: false,
  fixedBatchCode: '',
  physicalWarehouse: '物理仓A',
  enableWms: true,
  wmsWarehouse: 'WMS-N01',
  easyWarehouseCode: 'YC-N01',
  syncInventory: false,
  externalPartner: false,
  thirdParty: false,
  frontWarehouse: false,
  addressName: 'North address',
  contact: 'Alex',
  mobile: '13800000001',
  phone: '',
  email: 'north@example.com',
  postalCode: '350000',
  province: '福建省',
  detailAddress: '示例园区 1 号',
  ...overrides,
});

const portal = '@nocobase/app-portal-inventory';

test('enforces warehouse permissions, validation and persistence', async ({
  testApp,
  app,
}) => {
  await app.container.resolve(portalCenterServiceToken).ensureInstalled(portal);
  const admin = await signIn(testApp, DEFAULT_ADMIN_CREDENTIALS);
  const access = portalAccess(portal);

  const grantRole = async (
    key: string,
    username: string,
    actions: readonly string[],
    scope: 'allRecords' | { view?: unknown; edit?: unknown } = 'allRecords',
  ) => {
    const grant: Record<string, unknown> = {};
    for (const action of actions) {
      grant[action] =
        typeof scope === 'string'
          ? { warehouses: scope }
          : { warehouses: scope[action as 'view' | 'edit'] };
    }
    const role = {
      key,
      title: key,
      grants: [
        { resource: access.resource, actions: [{ action: access.action }] },
        warehouseResource.reference().grant(grant as never),
      ],
    };
    expect(
      (await admin.fetch('/authorization/permissionSets', write(role))).status,
    ).toBe(201);
    const account = {
      name: username,
      username,
      email: username + '@example.test',
      password: 'Inventory-Reader-Demo-42!',
      roleScopes: { app: [key] },
    };
    expect((await admin.fetch('/users', write(account))).status).toBe(201);
    return signIn(testApp, {
      username,
      password: account.password,
    });
  };

  // A role holding the portal switch but no warehouse business action is refused the API itself.
  const noGrant = {
    key: 'warehouse-no-action',
    title: 'Warehouse no action',
    grants: [
      { resource: access.resource, actions: [{ action: access.action }] },
    ],
  };
  expect(
    (await admin.fetch('/authorization/permissionSets', write(noGrant))).status,
  ).toBe(201);
  expect(
    (
      await admin.fetch(
        '/users',
        write({
          name: 'No grant',
          username: 'nogrant',
          email: 'nogrant@example.test',
          password: 'Inventory-Reader-Demo-42!',
          roleScopes: { app: [noGrant.key] },
        }),
      )
    ).status,
  ).toBe(201);
  const blocked = await signIn(testApp, {
    username: 'nogrant',
    password: 'Inventory-Reader-Demo-42!',
  });
  expect((await blocked.fetch('/portals/inventory/warehouses')).status).toBe(
    403,
  );

  const reader = await grantRole('warehouse-reader', 'warehousereader', [
    'view',
  ]);

  // A pre-migration style row: the status field and timestamps carry the new model.
  const officialId = randomUUID();
  await app.container
    .resolve(databaseManagerToken)
    .connection()
    .repository('inventoryWarehouses')
    .createOne({
      values: {
        id: officialId,
        code: 'WH-OFFICIAL',
        name: 'Official warehouse',
        status: 'official',
        enabled: true,
        enableWms: false,
        syncInventory: true,
        thirdParty: false,
        easyWarehouseCode: 'YC-OFFICIAL',
        createdAt: new Date('2026-12-01T00:00:00.000Z').toISOString(),
        createdBy: 'seed',
        updatedAt: new Date('2026-12-01T00:00:00.000Z').toISOString(),
        updatedBy: 'seed',
      } as never,
    });

  expect(
    (
      await reader.fetch(
        '/portals/inventory/warehouses',
        write(warehouseInput()),
      )
    ).status,
  ).toBe(403);

  const firstInput = warehouseInput();
  const created = await admin.fetch(
    '/portals/inventory/warehouses',
    write(firstInput),
  );
  expect(created.status).toBe(201);
  const {
    data: { id: firstId },
  } = await created.json();

  // The stored record starts as a draft created by the signed-in person.
  const createdDetail = await reader.fetch(
    '/portals/inventory/warehouses/' + firstId,
  );
  expect(createdDetail.status).toBe(200);
  expect((await createdDetail.json()).data).toMatchObject({
    id: firstId,
    ...firstInput,
    status: 'draft',
    createdBy: 'Super Admin',
    updatedBy: 'Super Admin',
  });

  // A duplicate inventory location code is refused with a dedicated reason.
  const duplicate = await admin.fetch(
    '/portals/inventory/warehouses',
    write(warehouseInput({ name: 'Duplicate' })),
  );
  expect(duplicate.status).toBe(409);
  expect((await duplicate.json()).error.reason).toBe(
    'INVENTORY_WAREHOUSE_CODE_EXISTS',
  );

  // Required fields are validated before anything is written.
  const invalid = await admin.fetch(
    '/portals/inventory/warehouses',
    write(warehouseInput({ code: 'WH-MISSING', name: '   ' })),
  );
  expect(invalid.status).toBe(400);

  // A second record for the list's filters and pagination.
  const secondInput = warehouseInput({
    code: 'WH-S02',
    name: 'South warehouse',
    easyWarehouseCode: 'YC-S02',
    enableWms: false,
    syncInventory: false,
    thirdParty: true,
    enabled: false,
  });
  expect(
    (await admin.fetch('/portals/inventory/warehouses', write(secondInput)))
      .status,
  ).toBe(201);

  const list = await reader.fetch(
    '/portals/inventory/warehouses?page=1&pageSize=2',
  );
  expect(list.status).toBe(200);
  const listBody = await list.json();
  expect(listBody.meta).toEqual({ total: 3, page: 1, pageSize: 2 });
  expect(listBody.data).toHaveLength(2);
  // Newest first; the seeded official row sorts last.
  expect(listBody.data.map((row: { code: string }) => row.code)).toEqual([
    'WH-S02',
    'WH-N01',
  ]);
  const page2 = await (
    await reader.fetch('/portals/inventory/warehouses?page=2&pageSize=2')
  ).json();
  expect(page2.data.map((row: { code: string }) => row.code)).toEqual([
    'WH-OFFICIAL',
  ]);

  // Fuzzy search covers code, name and EasyCang code, case-insensitively.
  for (const q of ['wh-s02', 'South', 'yc-n01']) {
    const found = await reader.fetch(
      '/portals/inventory/warehouses?q=' + encodeURIComponent(q),
    );
    expect(found.status).toBe(200);
    const body = await found.json();
    expect(body.meta.total).toBe(1);
    expect(body.data).toHaveLength(1);
  }

  // Each quick filter and a combination of them narrow the list.
  const filter = async (query: string) =>
    (
      await (
        await reader.fetch('/portals/inventory/warehouses?' + query)
      ).json()
    ).meta.total;
  expect(await filter('status=official')).toBe(1);
  expect(await filter('status=draft')).toBe(2);
  expect(await filter('enabled=false')).toBe(1);
  expect(await filter('enabled=true')).toBe(2);
  expect(await filter('enableWms=false')).toBe(2);
  expect(await filter('syncInventory=true')).toBe(1);
  expect(await filter('thirdParty=true')).toBe(1);
  expect(await filter('enabled=true&syncInventory=true')).toBe(1);
  expect(await filter('q=WH&thirdParty=true')).toBe(1);

  // A reader may not edit; an editor may, and the change persists.
  expect(
    (
      await reader.fetch(
        '/portals/inventory/warehouses/' + firstId,
        write(warehouseInput({ name: 'Changed' }), 'PATCH'),
      )
    ).status,
  ).toBe(403);
  expect(
    (await reader.fetch('/portals/inventory/warehouses/' + randomUUID()))
      .status,
  ).toBe(404);

  const editor = await grantRole('warehouse-editor', 'warehouseeditor', [
    'view',
    'edit',
  ]);
  const edited = await editor.fetch(
    '/portals/inventory/warehouses/' + firstId,
    write(
      warehouseInput({
        name: 'Renamed warehouse',
        easyWarehouseCode: 'YC-RENAMED',
        syncInventory: true,
      }),
      'PATCH',
    ),
  );
  expect(edited.status).toBe(200);
  const reloaded = await (
    await reader.fetch('/portals/inventory/warehouses/' + firstId)
  ).json();
  expect(reloaded.data).toMatchObject({
    name: 'Renamed warehouse',
    easyWarehouseCode: 'YC-RENAMED',
    syncInventory: true,
    status: 'draft',
    updatedBy: 'warehouseeditor',
  });
  const searched = await (
    await reader.fetch('/portals/inventory/warehouses?q=Renamed')
  ).json();
  expect(searched.meta.total).toBe(1);
});

test('restricts warehouse reads and edits to the granted record scope', async ({
  testApp,
  app,
}) => {
  await app.container.resolve(portalCenterServiceToken).ensureInstalled(portal);
  const admin = await signIn(testApp, DEFAULT_ADMIN_CREDENTIALS);
  const allowedResponse = await admin.fetch(
    '/portals/inventory/warehouses',
    write(warehouseInput({ code: 'WH-ALLOWED', name: 'Allowed' })),
  );
  expect(allowedResponse.status).toBe(201);
  const {
    data: { id: allowedId },
  } = await allowedResponse.json();
  const hiddenResponse = await admin.fetch(
    '/portals/inventory/warehouses',
    write(warehouseInput({ code: 'WH-HIDDEN', name: 'Hidden' })),
  );
  expect(hiddenResponse.status).toBe(201);

  const scope = selection.recordAccess('customFilter', {
    filter: buildFilter((f) => f.string('id').eq(allowedId)).root,
  });
  const access = portalAccess(portal);
  const role = {
    key: 'warehouse-scoped',
    title: 'Scoped warehouse editor',
    grants: [
      { resource: access.resource, actions: [{ action: access.action }] },
      warehouseResource.reference().grant({
        view: { warehouses: scope },
        edit: { warehouses: scope },
      }),
    ],
  };
  expect(
    (await admin.fetch('/authorization/permissionSets', write(role))).status,
  ).toBe(201);
  const account = {
    name: 'Scoped warehouse user',
    username: 'scopedwarehouse',
    email: 'scopedwarehouse@example.test',
    password: 'Scoped-Demo-42!',
    roleScopes: { app: [role.key] },
  };
  expect((await admin.fetch('/users', write(account))).status).toBe(201);
  const user = await signIn(testApp, {
    username: account.username,
    password: account.password,
  });

  const list = await user.fetch('/portals/inventory/warehouses');
  expect(list.status).toBe(200);
  expect((await list.json()).data.map((row: { id: string }) => row.id)).toEqual(
    [allowedId],
  );
  expect(
    (await user.fetch('/portals/inventory/warehouses/' + randomUUID())).status,
  ).toBe(404);
  const hiddenEdit = await user.fetch(
    '/portals/inventory/warehouses/' + (await hiddenResponse.json()).data.id,
    write(warehouseInput({ code: 'WH-HIDDEN', name: 'Changed' }), 'PATCH'),
  );
  expect(hiddenEdit.status).toBe(404);
  const allowedEdit = await user.fetch(
    '/portals/inventory/warehouses/' + allowedId,
    write(warehouseInput({ code: 'WH-ALLOWED', name: 'Changed' }), 'PATCH'),
  );
  expect(allowedEdit.status).toBe(200);
});
