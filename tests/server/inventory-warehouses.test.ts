import { randomUUID } from 'node:crypto';
import { createAppTest } from '@nocobase/app-testing/server';
import {
  DEFAULT_ADMIN_CREDENTIALS,
  signIn,
} from '@nocobase/app-plugin-authentication/testing';
import { portalAccess } from '@nocobase/app-plugin-multi-portal/client/routes';
import { portalCenterServiceToken } from '@nocobase/app-plugin-multi-portal/server';
import { selection } from '@nocobase/authorization/core';
import { buildFilter } from '@nocobase/repository-input';
import { expect } from 'vitest';
import { createStandaloneServer } from '../../server/standalone.js';
import { warehouseResource } from '../../packages/app-portal-inventory/server/providers/warehouses.js';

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
    'Idempotency-Key': [Date.now(), randomUUID()].join('.'),
  },
  body: JSON.stringify(input),
});

const baseWarehouse = {
  name: 'North warehouse',
  code: 'WH-N01',
  company: '福州东西',
  factory: '美国东西',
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
  warehouseCode: 'YC-N01',
  syncInventory: true,
  externalPartner: false,
  thirdParty: false,
  frontWarehouse: false,
  addressName: 'North address',
  contact: 'Manager',
  mobile: '13800000000',
  phone: '',
  email: '',
  postalCode: '',
  province: '',
  detailAddress: '1 North Road',
};

test('enforces warehouse permissions, search, filters and persistence', async ({
  testApp,
}) => {
  await testApp.application.container
    .resolve(portalCenterServiceToken)
    .ensureInstalled('@nocobase/app-portal-inventory');
  const path = '/portals/inventory/warehouses';
  expect((await testApp.request('/portals/inventory/warehouses')).status).toBe(
    401,
  );
  const admin = await signIn(testApp, DEFAULT_ADMIN_CREDENTIALS);

  const north = await admin.fetch(path, write(baseWarehouse));
  expect(north.status).toBe(201);
  const northId = (await north.json()).data.id;
  expect((await admin.fetch(path, write(baseWarehouse))).status).toBe(409);

  const draft = await admin.fetch(
    path,
    write({
      ...baseWarehouse,
      code: 'WH-S02',
      name: 'South warehouse',
      warehouseCode: 'YC-S02',
    }),
  );
  expect(draft.status).toBe(201);
  const draftId = (await draft.json()).data.id;
  const disabled = await admin.fetch(
    path,
    write({
      ...baseWarehouse,
      code: 'WH-E03',
      name: 'East warehouse',
      enabled: false,
      enableWms: false,
      syncInventory: false,
      warehouseCode: '',
      thirdParty: true,
    }),
  );
  expect(disabled.status).toBe(201);

  const detail = await admin.fetch(path + '/' + northId);
  expect(detail.status).toBe(200);
  const record = (await detail.json()).data;
  expect(record).toMatchObject({
    id: northId,
    code: 'WH-N01',
    status: 'draft',
    company: '福州东西',
    enableWms: true,
  });
  expect(record.createdBy).toBeTruthy();
  expect(record.updatedBy).toBeTruthy();

  const duplicated = await admin.fetch(
    path,
    write({ ...baseWarehouse, name: 'Duplicate', code: 'WH-N01' }),
  );
  expect(duplicated.status).toBe(409);

  const edited = await admin.fetch(
    path + '/' + northId,
    write({ ...baseWarehouse, name: 'North updated' }, 'PATCH'),
  );
  expect(edited.status).toBe(200);
  const reread = (await (await admin.fetch(path + '/' + northId)).json()).data;
  expect(reread).toMatchObject({ name: 'North updated', status: 'draft' });

  // A reader may list and read, but may not create or edit.
  const access = portalAccess('@nocobase/app-portal-inventory');
  const role = {
    key: 'warehouse-reader',
    title: 'Warehouse reader',
    grants: [
      { resource: access.resource, actions: [{ action: access.action }] },
      warehouseResource
        .reference()
        .grant({ view: { warehouses: 'allRecords' } }),
    ],
  };
  expect(
    (await admin.fetch('/authorization/permissionSets', write(role))).status,
  ).toBe(201);
  const account = {
    name: 'Warehouse reader',
    username: 'warehousereader',
    email: 'warehousereader@example.test',
    password: 'Warehouse-Reader-42!',
    roleScopes: { app: [role.key] },
  };
  expect((await admin.fetch('/users', write(account))).status).toBe(201);
  const reader = await signIn(testApp, {
    username: account.username,
    password: account.password,
  });

  expect(
    (await reader.fetch(path, write({ ...baseWarehouse, code: 'X-1' }))).status,
  ).toBe(403);
  expect(
    (
      await reader.fetch(
        path + '/' + northId,
        write({ ...baseWarehouse, enabled: false }, 'PATCH'),
      )
    ).status,
  ).toBe(403);

  const all = await reader.fetch(path);
  const allBody = await all.json();
  expect(allBody.meta).toMatchObject({ total: 3, page: 1, pageSize: 20 });
  expect(allBody.data).toHaveLength(3);

  const bySearch = await reader.fetch(path + '?search=N01');
  expect(
    (await bySearch.json()).data.map((row: { id: string }) => row.id),
  ).toEqual([northId]);
  const byWarehouseCode = await reader.fetch(path + '?search=YC-');
  expect((await byWarehouseCode.json()).data).toHaveLength(2);

  const draftOnly = await reader.fetch(path + '?status=draft');
  expect((await draftOnly.json()).data).toHaveLength(3);
  const disabledOnly = await reader.fetch(path + '?enabled=false');
  expect((await disabledOnly.json()).data).toHaveLength(1);
  const noWms = await reader.fetch(path + '?enableWms=false');
  expect((await noWms.json()).data).toHaveLength(1);
  const noSync = await reader.fetch(path + '?syncInventory=false');
  expect((await noSync.json()).data).toHaveLength(1);
  const thirdParty = await reader.fetch(path + '?thirdParty=true');
  expect((await thirdParty.json()).data).toHaveLength(1);
  const combined = await reader.fetch(
    path + '?enabled=false&enableWms=false&thirdParty=true',
  );
  expect((await combined.json()).data).toHaveLength(1);

  const page = await reader.fetch(path + '?page=2&pageSize=2');
  const pageBody = await page.json();
  expect(pageBody.data).toHaveLength(1);
  expect(pageBody.meta).toMatchObject({ total: 3, page: 2, pageSize: 2 });

  // The draft created above is still a draft and keeps its id.
  expect(draftId).toBeTruthy();
});

test('restricts warehouses to the granted data scope', async ({ testApp }) => {
  await testApp.application.container
    .resolve(portalCenterServiceToken)
    .ensureInstalled('@nocobase/app-portal-inventory');
  const path = '/portals/inventory/warehouses';
  const admin = await signIn(testApp, DEFAULT_ADMIN_CREDENTIALS);
  const allowedResponse = await admin.fetch(
    path,
    write({ ...baseWarehouse, code: 'SCOPE-A', name: 'Allowed' }),
  );
  const allowed = (await allowedResponse.json()).data;
  const hiddenResponse = await admin.fetch(
    path,
    write({ ...baseWarehouse, code: 'SCOPE-B', name: 'Hidden' }),
  );
  const hidden = (await hiddenResponse.json()).data;

  const scope = selection.recordAccess('customFilter', {
    filter: buildFilter((f) => f.string('id').eq(allowed.id)).root,
  });
  const access = portalAccess('@nocobase/app-portal-inventory');
  const role = {
    key: 'warehouse-scoped',
    title: 'Scoped warehouse editor',
    grants: [
      { resource: access.resource, actions: [{ action: access.action }] },
      warehouseResource.reference().grant({
        view: { warehouses: scope },
        create: { warehouses: scope },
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
    password: 'Scoped-Warehouse-42!',
    roleScopes: { app: [role.key] },
  };
  expect((await admin.fetch('/users', write(account))).status).toBe(201);
  const user = await signIn(testApp, {
    username: account.username,
    password: account.password,
  });
  const list = await user.fetch(path);
  expect((await list.json()).data.map((row: { id: string }) => row.id)).toEqual(
    [allowed.id],
  );
  expect((await user.fetch(path + '/' + hidden.id)).status).toBe(404);
  expect(
    (
      await user.fetch(
        path + '/' + hidden.id,
        write({ ...baseWarehouse, code: 'SCOPE-B', name: 'Nope' }, 'PATCH'),
      )
    ).status,
  ).toBe(404);
  expect(
    (
      await user.fetch(
        path + '/' + allowed.id,
        write(
          { ...baseWarehouse, code: 'SCOPE-A', name: 'Allowed updated' },
          'PATCH',
        ),
      )
    ).status,
  ).toBe(200);
});
