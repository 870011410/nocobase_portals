import { randomUUID } from 'node:crypto';
import { createAppTest } from '@nocobase/app-testing/server';
import {
  DEFAULT_ADMIN_CREDENTIALS,
  signIn,
} from '@nocobase/app-plugin-authentication/testing';
import { portalAccess } from '@nocobase/app-plugin-multi-portal/client/routes';
import { expect } from 'vitest';
import { createStandaloneServer } from '../../server/standalone.js';
import { salesPortalResource } from '../../packages/app-portal-sales/server/sales-resources.js';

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

test('enforces sales grants and persists linked records with replay protection', async ({
  testApp,
}) => {
  const admin = await signIn(testApp, DEFAULT_ADMIN_CREDENTIALS);
  const access = portalAccess('@nocobase/app-portal-sales');
  const role = {
    key: 'sales-reader',
    title: 'Sales reader',
    grants: [
      { resource: access.resource, actions: [{ action: access.action }] },
      salesPortalResource.reference().grant({
        view: {
          customers: 'allRecords',
          opportunities: 'allRecords',
          followUps: 'allRecords',
        },
      }),
    ],
  };
  expect(
    (await admin.fetch('/authorization/permissionSets', write(role))).status,
  ).toBe(201);
  const account = {
    name: 'Sales reader',
    username: 'salesreader',
    email: 'salesreader@example.test',
    password: 'Sales-Reader-Demo-42!',
    roleScopes: { app: [role.key] },
  };
  expect((await admin.fetch('/users', write(account))).status).toBe(201);
  const reader = await signIn(testApp, {
    username: account.username,
    password: account.password,
  });
  const input = {
    name: 'Meridian',
    company: 'Meridian Studio',
    phone: '',
    email: '',
  };
  const customerRequest = write(input);
  expect(
    (await reader.fetch('/portals/sales/customers', customerRequest)).status,
  ).toBe(403);
  const created = await admin.fetch(
    '/portals/sales/customers',
    customerRequest,
  );
  expect(created.status).toBe(201);
  const { data: customer } = await created.json();
  const replay = await admin.fetch('/portals/sales/customers', customerRequest);
  expect(replay.headers.get('Idempotency-Replayed')).toBe('true');
  expect(await replay.json()).toEqual({ data: customer });
  expect(
    (await admin.fetch('/portals/sales/customers', write(input))).status,
  ).toBe(409);
  expect(
    (
      await admin.fetch(
        '/portals/sales/opportunities',
        write({
          customerId: randomUUID(),
          title: 'Missing parent',
          amount: 100,
        }),
      )
    ).status,
  ).toBe(404);
  const createdOpportunity = await admin.fetch(
    '/portals/sales/opportunities',
    write({ customerId: customer.id, title: 'Renewal', amount: 100 }),
  );
  expect(createdOpportunity.status).toBe(201);
  const { data: opportunity } = await createdOpportunity.json();
  const path = '/portals/sales/opportunities/' + opportunity.id;
  expect(
    (
      await admin.fetch(
        path + '/followUps',
        write({ content: 'Review is scheduled' }),
      )
    ).status,
  ).toBe(201);
  expect(
    (await reader.fetch(path, write({ stage: 'proposal' }, 'PATCH'))).status,
  ).toBe(403);
  expect(
    (await admin.fetch(path, write({ stage: 'proposal' }, 'PATCH'))).status,
  ).toBe(200);
  const workspace = await reader.fetch('/portals/sales/workspace');
  expect(workspace.status).toBe(200);
  expect((await workspace.json()).data).toMatchObject({
    customers: [{ id: customer.id, name: input.name }],
    opportunities: [
      { id: opportunity.id, customerId: customer.id, stage: 'proposal' },
    ],
  });
  const followUps = await reader.fetch(path + '/followUps');
  expect(followUps.status).toBe(200);
  expect((await followUps.json()).data).toMatchObject([
    { content: 'Review is scheduled' },
  ]);
});

test('bounds each sales list and resolves selections independently of the current pages', async ({
  testApp,
}) => {
  const admin = await signIn(testApp, DEFAULT_ADMIN_CREDENTIALS);
  const createCustomer = async () => {
    const response = await admin.fetch(
      '/portals/sales/customers',
      write({ name: randomUUID(), company: 'Paged', phone: '', email: '' }),
    );
    expect(response.status).toBe(201);
    return (await response.json()).data.id as string;
  };
  const customerId = await createCustomer();
  for (let index = 0; index < 21; index++) {
    await createCustomer();
    const response = await admin.fetch(
      '/portals/sales/opportunities',
      write({ customerId, title: 'Paged ' + index, amount: 10 }),
    );
    expect(response.status).toBe(201);
  }
  const path = '/portals/sales/workspace';
  const read = async (query: string) => {
    const response = await admin.fetch(path + '?' + query);
    expect(response.status).toBe(200);
    return (await response.json()).data;
  };
  const first = await read('stage=lead&customerId=' + customerId);
  expect(first.customers).toHaveLength(20);
  expect(first.opportunities).toHaveLength(20);
  expect(first.related).toHaveLength(20);
  expect(first.stageCounts.lead).toBe(21);
  expect(first).toMatchObject({
    moreCustomers: true,
    moreOpportunities: true,
    moreRelated: true,
  });
  const selected = first.opportunities[0].id;
  const last = await read(
    new URLSearchParams({
      customerPage: '2',
      opportunityPage: '2',
      relatedPage: '2',
      stage: 'lead',
      customerId,
      opportunityId: selected,
    }).toString(),
  );
  expect(last.opportunities).toHaveLength(1);
  expect(last.related).toHaveLength(1);
  expect(last.opportunities[0].id).not.toBe(selected);
  expect(last.customerNames[customerId]).toBe(first.customer.name);
  expect(last).toMatchObject({
    moreCustomers: false,
    moreOpportunities: false,
    moreRelated: false,
    customer: { id: customerId },
    opportunity: { id: selected },
  });
  const lost = await read('stage=lost');
  expect(lost.opportunities).toEqual([]);
  expect(lost.stageCounts.lead).toBe(21);
  expect((await admin.fetch(path + '?opportunityPage=0')).status).toBe(400);
});
