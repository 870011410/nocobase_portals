import { randomUUID } from 'node:crypto';
import { createAppTest } from '@nocobase/app-testing/server';
import {
  DEFAULT_ADMIN_CREDENTIALS,
  signIn,
} from '@nocobase/app-plugin-authentication/testing';
import { portalAccess } from '@nocobase/app-plugin-multi-portal/client/routes';
import { portalCenterServiceToken } from '@nocobase/app-plugin-multi-portal/server';
import { expect } from 'vitest';
import { createStandaloneServer } from '../../server/standalone.js';
import { inventoryPortalResource } from '../../packages/app-portal-inventory/server/supplier-resources.js';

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

test('enforces supplier scopes, normalizes codes and searches suppliers', async ({
  testApp,
}) => {
  await testApp.application.container
    .resolve(portalCenterServiceToken)
    .ensureInstalled('@nocobase/app-portal-inventory');
  const admin = await signIn(testApp, DEFAULT_ADMIN_CREDENTIALS);
  const access = portalAccess('@nocobase/app-portal-inventory');
  const role = {
    key: 'supplier-reader',
    title: 'Supplier reader',
    grants: [
      { resource: access.resource, actions: [{ action: access.action }] },
      inventoryPortalResource
        .reference()
        .grant({ view: { suppliers: 'allRecords' } }),
    ],
  };
  const roleResponse = await admin.fetch(
    '/authorization/permissionSets',
    write(role),
  );
  expect(roleResponse.status, await roleResponse.text()).toBe(201);
  const account = {
    name: 'Supplier reader',
    username: 'supplierreader',
    email: 'supplierreader@example.test',
    password: 'Supplier-Reader-Demo-42!',
    roleScopes: { app: [role.key] },
  };
  expect((await admin.fetch('/users', write(account))).status).toBe(201);
  const reader = await signIn(testApp, {
    username: account.username,
    password: account.password,
  });
  const input = {
    name: 'Acme Parts',
    code: ' abc ',
    contact: 'Alex',
    phone: '555',
    status: 'active',
  };
  expect((await testApp.request('/portals/inventory/suppliers')).status).toBe(
    401,
  );
  expect(
    (await reader.fetch('/portals/inventory/suppliers', write(input))).status,
  ).toBe(403);
  const createRequest = write(input);
  const created = await admin.fetch(
    '/portals/inventory/suppliers',
    createRequest,
  );
  expect(created.status).toBe(201);
  const { data } = await created.json();
  const replay = await admin.fetch(
    '/portals/inventory/suppliers',
    createRequest,
  );
  expect(replay.headers.get('Idempotency-Replayed')).toBe('true');
  expect(await replay.json()).toEqual({ data });
  expect(
    (
      await admin.fetch(
        '/portals/inventory/suppliers',
        write({ ...input, code: 'ABC' }),
      )
    ).status,
  ).toBe(409);
  const found = await reader.fetch(
    '/portals/inventory/suppliers?q=abc&status=active',
  );
  expect(found.status).toBe(200);
  expect((await found.json()).data).toMatchObject([
    { id: data.id, code: 'ABC', name: 'Acme Parts' },
  ]);
  expect(
    (
      await reader.fetch(
        `/portals/inventory/suppliers/${data.id}`,
        write({ ...input, name: 'Changed' }, 'PATCH'),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await admin.fetch(
        `/portals/inventory/suppliers/${data.id}`,
        write({ ...input, name: 'Changed', status: 'inactive' }, 'PATCH'),
      )
    ).status,
  ).toBe(200);
  expect(
    (
      await (
        await reader.fetch(
          '/portals/inventory/suppliers?q=Changed&status=inactive',
        )
      ).json()
    ).data,
  ).toMatchObject([{ id: data.id, name: 'Changed' }]);
});
