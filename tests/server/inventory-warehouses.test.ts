import { randomUUID } from 'node:crypto';
import {
  DEFAULT_ADMIN_CREDENTIALS,
  signIn,
} from '@nocobase/app-plugin-authentication/testing';
import { portalAccess } from '@nocobase/app-plugin-multi-portal/client/routes';
import { portalCenterServiceToken } from '@nocobase/app-plugin-multi-portal/server';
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

test('applies warehouse permissions, searches by code and name, and persists availability', async ({
  testApp,
  app,
}) => {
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
  const admin = await signIn(testApp, DEFAULT_ADMIN_CREDENTIALS);
  const access = portalAccess('@nocobase/app-portal-inventory');
  const role = {
    key: 'inventory-reader',
    title: 'Inventory reader',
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
    name: 'Inventory reader',
    username: 'inventoryreader',
    email: 'inventoryreader@example.test',
    password: 'Inventory-Reader-Demo-42!',
    roleScopes: { app: [role.key] },
  };
  expect((await admin.fetch('/users', write(account))).status).toBe(201);
  const reader = await signIn(testApp, {
    username: account.username,
    password: account.password,
  });
  const path = '/portals/inventory/warehouses';
  const warehouse = {
    code: 'WH-N01',
    name: 'North warehouse',
    address: '1 North Road',
    manager: 'Test manager',
  };
  expect((await reader.fetch(path, write(warehouse))).status).toBe(403);
  const created = await admin.fetch(path, write(warehouse));
  expect(created.status).toBe(201);
  const {
    data: { id },
  } = await created.json();
  expect((await admin.fetch(path, write(warehouse))).status).toBe(409);
  expect(
    (
      await admin.fetch(
        path,
        write({ ...warehouse, code: 'WH-S01', name: 'South warehouse' }),
      )
    ).status,
  ).toBe(201);
  const recordPath = path + '/' + id;
  expect(
    (await reader.fetch(recordPath, write({ enabled: false }, 'PATCH'))).status,
  ).toBe(403);
  for (const enabled of [false, true]) {
    expect(
      (await admin.fetch(recordPath, write({ enabled }, 'PATCH'))).status,
    ).toBe(200);
    for (const search of ['N01', 'North']) {
      const result = await reader.fetch(path + '?search=' + search);
      expect(result.status).toBe(200);
      expect((await result.json()).data).toMatchObject([
        { ...warehouse, id, enabled },
      ]);
    }
  }
  expect((await (await reader.fetch(path)).json()).data).toHaveLength(2);
  const page = await reader.fetch(path + '?page=2&pageSize=1');
  expect(page.status).toBe(200);
  const pageBody = await page.json();
  expect(pageBody.meta).toEqual({ total: 2, page: 2, pageSize: 1 });
  expect(pageBody.data).toHaveLength(1);
  expect(pageBody.data[0]).toMatchObject({
    status: 'draft',
    yicangCode: '',
    wmsEnabled: false,
    syncToYicang: false,
    yicangExternalPartner: false,
    yicangThirdParty: false,
    createdAt: expect.any(String),
  });
  expect(
    (await (await reader.fetch(path + '?enabled=false')).json()).data,
  ).toHaveLength(0);
  expect(
    (await (await reader.fetch(path + '?q=WH-S')).json()).data,
  ).toHaveLength(1);
  expect(
    (await (await reader.fetch(path + '?status=official')).json()).data,
  ).toHaveLength(0);
});
