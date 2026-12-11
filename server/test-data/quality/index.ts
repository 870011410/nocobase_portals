import { createHash } from 'node:crypto';
import { hashPassword, verifyPassword } from 'better-auth/crypto';
import type { DatabaseConnection } from '@nocobase/db';
import { salesPortalResource } from '../../../packages/app-portal-sales/server/sales-resources.js';
import baseline from './baseline.json' with { type: 'json' };

const settings = {
  permissionSets: 'authorization.permission-sets',
  defaultAccess: 'authorization.default-access',
  sharingRules: 'authorization.sharing-rules',
  restrictionRules: 'authorization.restriction-rules',
};

const permissionReader = 'settingsreader';
const accountReader = 'accountreader';
const prefKey = 'quality.display';
const stamp = '2026-01-01T00:00:00.000Z';
const scopes = {
  customers: 'allRecords',
  opportunities: 'allRecords',
  followUps: 'allRecords',
} as const;
const inbox = '/api/notificationInApp/messages';
const preferences = '/api/users/me/preferences';

function grantsFor(action: string) {
  if (action === 'portal:sales/access')
    return {
      resource: { type: 'portal', id: '@nocobase/app-portal-sales' },
      actions: [{ action: 'access' }],
    };
  const sales = salesPortalResource.reference();
  if (action === 'sales.portal.view') return sales.grant({ view: scopes });
  if (action === 'sales.portal.create') return sales.grant({ create: scopes });
  if (action === 'sales.portal.edit')
    return sales.grant({ edit: { opportunities: 'allRecords' } });
  if (action === 'user/read')
    return {
      resource: { type: 'user', id: '*' },
      actions: [{ action: 'read' }],
    };
  if (!action.startsWith('settings:') || !action.endsWith('/read'))
    throw new Error('Unknown fixture grant');
  return {
    resource: { type: 'settings', id: action.slice(9, -5) },
    actions: [{ action: 'read' }],
  };
}

export async function generateQuality(
  db: DatabaseConnection,
  password: string,
) {
  const q = db.query;
  const extra = [
    { key: accountReader, grants: ['user/read'] },
    {
      key: permissionReader,
      grants: [...Object.values(settings), 'foundation.plugins']
        .map((id) => 'settings:' + id + '/read')
        .concat('user/read'),
    },
  ].map(({ key, grants }) => ({
    key,
    grants,
    id: 'quality-' + key,
    signIn: { username: key },
    purpose: 'Built-in API read control',
  }));
  const identities = [...baseline.identities, ...extra];
  const protectedRecords = [...baseline.protected];
  const paths: Record<string, Record<string, unknown>> = {
    ...baseline.bindings.paths,
  };
  const requests: Record<string, { requiredGrants: string[] }> = {};
  const declarations: {
    on: string[];
    access?: string;
    reason?: string;
    action?: string;
  }[] = [...baseline.declarations];

  // Refuse a mixed business database even when the caller selected a dedicated directory.
  for (const table of [
    'salesCustomers',
    'salesOpportunities',
    'salesFollowUps',
  ]) {
    const ids = baseline.protected
      .filter((r) => r.entity === table)
      .map((r) => r.id);
    if (
      await q
        .selectFrom(table)
        .select('id')
        .where('id', 'not in', ids)
        .executeTakeFirst()
    )
      throw new Error('Unrelated business rows in ' + table);
  }

  const fixtureIds = identities.map((identity) => identity.id);
  const admins = await q
    .selectFrom('authorizationPermissionSetAssignments')
    .select('subjectId')
    .where('subjectType', '=', 'user')
    .where('permissionSetKey', '=', 'root')
    .execute();
  if (
    admins.length !== 1 ||
    fixtureIds.includes(String(admins[0].subjectId)) ||
    (await q
      .selectFrom('user')
      .select('id')
      .where('id', 'not in', [...fixtureIds, admins[0].subjectId])
      .executeTakeFirst())
  )
    throw new Error(
      'Quality fixtures require a dedicated database with only the initial administrator and fixture accounts',
    );
  const assignments = await q
    .selectFrom('authorizationPermissionSetAssignments')
    .select(['subjectId', 'permissionSetKey'])
    .where('subjectType', '=', 'user')
    .where('subjectId', 'in', fixtureIds)
    .execute();
  if (
    assignments.some(
      (row) =>
        !identities.some(
          (identity) =>
            identity.id === row.subjectId &&
            identity.grants.length &&
            row.permissionSetKey === 'quality-' + identity.key,
        ),
    )
  )
    throw new Error('Unexpected role assignment on a quality identity');

  async function insert(
    table: string,
    id: string,
    fields: Record<string, unknown>,
  ) {
    const row = await q
      .selectFrom(table)
      .select(Object.keys(fields))
      .where('id', '=', id)
      .executeTakeFirst();
    if (!row)
      await q
        .insertInto(table)
        .values({
          id,
          ...fields,
          ...(table.startsWith('sales')
            ? {}
            : { createdAt: stamp, updatedAt: stamp }),
        })
        .execute();
    else if (
      Object.entries(fields).some(([key, value]) => {
        const actual = row[key];
        if (key === 'followedAt')
          return new Date(String(actual)).getTime() !== Date.parse(stamp);
        if (key === 'enabled') return Boolean(actual) !== value;
        if (key === 'amount') return Number(actual) !== value;
        return typeof actual === 'object' && actual !== null
          ? JSON.stringify(actual) !== value
          : String(actual) !== String(value);
      })
    )
      throw new Error('Quality fixture changed in ' + table);
  }
  for (const [label, ids] of Object.entries(baseline.entities)) {
    const marker = 'Quality-Sales-' + label + '-';
    await insert('salesCustomers', ids.customerId, {
      name: marker + 'Customer',
      company: marker + 'Company',
    });
    await insert('salesOpportunities', ids.opportunityId, {
      customerId: ids.customerId,
      title: marker + 'Opportunity',
      amount: 60,
      stage: 'lead',
    });
    await insert('salesFollowUps', ids.followUpId, {
      opportunityId: ids.opportunityId,
      content: marker + 'FollowUp',
      followedAt: stamp,
    });
  }
  for (const identity of identities) {
    const { id, key } = identity;
    await insert('user', id, {
      name: 'Quality ' + key,
      username: key,
      email: key + '@example.invalid',
    });
    const accountId = 'quality-login-' + key;
    const existing = await q
      .selectFrom('account')
      .select(['userId', 'accountId', 'providerId', 'password'])
      .where('id', '=', accountId)
      .executeTakeFirst();
    if (!existing)
      await insert('account', accountId, {
        userId: id,
        accountId: id,
        providerId: 'credential',
        password: await hashPassword(password),
      });
    else if (
      existing.userId !== id ||
      existing.accountId !== id ||
      existing.providerId !== 'credential' ||
      !(await verifyPassword({ hash: String(existing.password), password }))
    )
      throw new Error('Quality login differs from the fixture');
    if (identity.grants.length) {
      const role = 'quality-' + key;
      await insert('authorizationPermissionSets', role, {
        key: role,
        title: JSON.stringify('Quality ' + key),
        grants: JSON.stringify(identity.grants.map(grantsFor)),
      });
      await insert('authorizationPermissionSetAssignments', role, {
        subjectType: 'user',
        subjectId: id,
        permissionSetKey: role,
      });
    }
  }
  const personal = [];
  for (const owner of [identities[0], extra[0]]) {
    const id = 'quality-inbox-' + owner.key;
    const marker = 'Quality-Inbox-' + owner.key;
    await insert('notificationInAppItems', id, {
      userId: owner.id,
      deliveryId: id,
      notificationId: id,
      title: marker,
      body: marker,
    });
    const preferenceId = 'quality-pref-' + owner.key;
    const value = 'Quality-Preference-' + owner.key;
    await insert('userPreferences', preferenceId, {
      userId: owner.id,
      key: prefKey,
      value: JSON.stringify(value),
    });
    const keyId = 'quality-key-' + owner.key;
    const keyName = 'Quality-Key-' + owner.key;
    await insert('apikey', keyId, {
      referenceId: owner.id,
      name: keyName,
      key: createHash('sha256').update(keyId).digest('hex'),
      enabled: false,
    });
    personal.push({ ownerId: owner.id, messageId: id, preferenceId, keyId });
    for (const [entity, recordId, token, readBack] of [
      ['notificationInAppItems', id, marker, inbox],
      ['userPreferences', preferenceId, value, preferences],
      ['apikey', keyId, keyName, '/api/apiKeys/' + keyId],
    ] as const)
      protectedRecords.push({
        entity,
        id: recordId,
        markers: [token],
        read: [owner.key],
        write: [owner.key],
        boundary: 'personal',
        readBack,
      });
  }
  const own = [
    `GET ${preferences}`,
    `PATCH ${preferences}`,
    `PUT ${preferences}/{key}`,
    `DELETE ${preferences}/{key}`,
    `GET ${inbox}`,
    `GET ${inbox}/unreadCount`,
    `POST ${inbox}/markAllRead`,
  ];
  declarations.push({
    on: own,
    access: 'own',
    reason: 'The authenticated user owns the data.',
  });
  paths[preferences + '/{key}'] = { key: prefKey, value: 'compact' };
  for (const suffix of ['', '/catalog'])
    paths['GET /api/apiKeys/{keyId}' + suffix] = { keyId: personal[0].keyId };
  declarations.push({
    on: ['GET /api/authorization/permissions'],
    access: 'own',
    reason: 'Returns the signed-in user’s permission snapshot.',
  });
  const inspector = '/api/authorization/inspector';
  declarations.push({
    on: [
      'GET ' + inspector + '/options',
      'GET ' + inspector + '/subjects/{type}',
      'GET ' + inspector + '/configuredAccess',
      'POST ' + inspector + '/subjects/{type}/resolve',
      'POST ' + inspector + '/decide',
      'POST ' + inspector + '/batchDecide',
      'POST ' + inspector + '/records',
    ],
    access: 'none',
    reason:
      'The inspector requires an unrestricted administrator; no assignable business action grants it.',
  });
  paths[inspector + '/subjects/{type}'] = { type: 'user' };
  paths[inspector + '/configuredAccess'] = {
    subjectType: 'user',
    subjectId: identities[0].id,
  };
  const messageId = personal[0].messageId;
  for (const suffix of ['', '/markRead', '/markUnread'])
    paths[inbox + '/{messageId}' + suffix] = { messageId };
  declarations.push({
    on: ['GET /api/users', 'GET /api/users/options', 'GET /api/users/{userId}'],
    action: 'user/read',
  });
  paths['GET /api/users/{userId}'] = { userId: identities[0].id };
  declarations.push({
    on: ['GET /api/foundation/plugins'],
    action: 'settings:foundation.plugins/read',
  });
  declarations.push({
    on: ['GET /api/authorization/permissionSets/grantableOptions'],
    access: 'signed-in',
    reason: 'The catalogue is filtered to the caller’s grants.',
  });
  for (const [segment, id] of Object.entries(settings)) {
    const root = '/api/authorization/' + segment;
    const on = [
      'GET ' + root,
      'GET ' + root + '/options',
      'GET ' + root + '/subjects/{type}',
    ];
    requests['GET ' + root + '/subjects/{type}'] = {
      requiredGrants: ['user/read'],
    };
    paths[root + '/subjects/{type}'] = { type: 'user' };
    if (segment === 'permissionSets') {
      for (const suffix of ['/{key}', '/{key}/assignments']) {
        paths['GET ' + root + suffix] = { key: 'quality-' + accountReader };
        on.push('GET ' + root + suffix);
      }
    } else {
      paths[root + '/records/{collection}'] = { collection: 'salesFollowUps' };
      on.push('GET ' + root + '/records/{collection}');
    }
    declarations.push({ on, action: 'settings:' + id + '/read' });
    for (const [verb, suffix, action] of [
      ['POST', '', 'create'],
      ['PATCH', '/{key}', 'update'],
      ['DELETE', '/{key}', 'delete'],
    ]) {
      declarations.push({
        on: [verb + ' ' + root + suffix],
        action: 'settings:' + id + '/' + action,
      });
    }
    const resolve = 'POST ' + root + '/subjects/{type}/resolve';
    paths[resolve] = { type: 'user', ids: [identities[0].id] };
    requests[resolve] = { requiredGrants: ['user/read'] };
    declarations.push({ on: [resolve], action: 'settings:' + id + '/read' });
  }
  return {
    ...baseline,
    identities,
    protected: protectedRecords,
    projects: [],
    entities: { ...baseline.entities, personal },
    bindings: { ...baseline.bindings, paths, requests },
    declarations,
  };
}
