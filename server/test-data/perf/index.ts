import { createHash } from 'node:crypto';
import type { DatabaseConnection } from '@nocobase/db';

const seed = 1367;
const stamp = '2026-01-01T00:00:00.000Z';
const dates = { createdAt: stamp, updatedAt: stamp };
const stages = ['lead', 'qualified', 'proposal', 'won', 'lost'];
const counts = {
  salesCustomers: 2000,
  salesOpportunities: 20000,
  salesFollowUps: 100000,
};
// Keep the three published sales bindings from the original on-site dataset.
const firstIds = {
  customer: '6bd6f995-f8ef-454a-9915-af2a65724527',
  opportunity: 'a69f6dba-46d1-4579-b1e7-673d3b4ac1f5',
  'follow-up': 'c2a91d9b-3bc9-4dbc-8055-f02459dafd81',
};
const prefixes = {
  customer: '13670001',
  opportunity: '13670002',
  'follow-up': '13670003',
};
function id(kind: keyof typeof firstIds, i: number) {
  return i === 0
    ? firstIds[kind]
    : `${prefixes[kind]}-0000-4000-8000-${String(i).padStart(12, '0')}`;
}
const digest = (value: string) =>
  createHash('sha256').update(value).digest('hex');

export async function generatePerformance(
  db: DatabaseConnection,
  token: string,
) {
  let state = seed;
  function random(limit: number) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * limit);
  }
  const customer = (i: number) => id('customer', i);
  const opportunity = (i: number) => id('opportunity', i);
  const rows = {
    salesCustomers: Array.from({ length: counts.salesCustomers }, (_, i) => ({
      id: customer(i),
      name: `Contact ${i}`,
      company: `Performance Company ${i}`,
    })),
    salesOpportunities: Array.from(
      { length: counts.salesOpportunities },
      (_, i) => ({
        id: opportunity(i),
        customerId: customer(i % counts.salesCustomers),
        title: `Proposal ${i}`,
        amount: random(5000000) / 100,
        stage: stages[random(stages.length)],
      }),
    ),
    salesFollowUps: Array.from({ length: counts.salesFollowUps }, (_, i) => ({
      id: id('follow-up', i),
      opportunityId: opportunity(i % counts.salesOpportunities),
      content: `Follow-up ${i}`,
      followedAt: new Date(
        Date.parse(stamp) + random(31536000) * 1000,
      ).toISOString(),
    })),
  };
  const q = db.query;
  for (const [table, fixtures] of Object.entries(rows)) {
    const relation =
      table === 'salesOpportunities'
        ? 'customerId'
        : table === 'salesFollowUps'
          ? 'opportunityId'
          : undefined;
    const stored = await q
      .selectFrom(table)
      .select(relation ? ['id', relation] : ['id'])
      .execute();
    const existing = new Map(stored.map((row) => [row.id, row]));
    const missing = fixtures.filter((row) => {
      const previous = existing.get(row.id);
      if (!previous) return true;
      if (relation && previous[relation] !== Reflect.get(row, relation))
        throw new Error('Performance relationship changed in ' + table);
      existing.delete(row.id);
      return false;
    });
    if (existing.size) throw new Error(`Unrelated business data in ${table}`);
    for (let offset = 0; offset < missing.length; offset += 150) {
      await q
        .insertInto(table)
        .values(missing.slice(offset, offset + 150))
        .execute();
    }
  }
  const admin = await q
    .selectFrom('authorizationPermissionSetAssignments')
    .innerJoin(
      'user',
      'user.id',
      'authorizationPermissionSetAssignments.subjectId',
    )
    .select('user.id as id')
    .where('subjectType', '=', 'user')
    .where('permissionSetKey', '=', 'root')
    .where('user.kind', '=', 'person')
    .orderBy('user.id')
    .executeTakeFirstOrThrow();
  const userId = String(admin.id);
  const key = 'perf-sales';
  const identityId = 'perf-service';
  const keyId = 'perf-personal-key';
  const conversationId = 'perf-conversation';
  const agentId = 'perf-agent';
  const skillId = 'perf-skill';
  const invitationId = 'perf-invitation';
  async function add(
    table: string,
    values: Record<string, unknown>,
    pk = 'id',
  ) {
    const bindings = Object.keys(values).filter(
      (field) =>
        field === 'key' ||
        field.endsWith('Id') ||
        field === 'tokenHash' ||
        field === 'status',
    );
    const existing = await q
      .selectFrom(table)
      .select([pk, ...bindings.filter((field) => field !== pk)])
      .where(pk, '=', values[pk])
      .executeTakeFirst();
    if (!existing) await q.insertInto(table).values(values).execute();
    else if (bindings.some((field) => existing[field] !== values[field]))
      throw new Error('Performance binding changed in ' + table);
  }
  await add('user', {
    id: identityId,
    name: 'Performance service',
    email: 'perf-service@example.invalid',
    kind: 'service',
    ...dates,
  });
  for (const [recordId, owner] of [
    [keyId, userId],
    ['perf-system-key', identityId],
  ]) {
    await add('apikey', {
      id: recordId,
      referenceId: owner,
      name: recordId,
      key: digest(recordId),
      enabled: false,
      ...dates,
    });
  }
  await add(
    'apiKeySystemKeys',
    { identityId, keyId: 'perf-system-key', ownerId: userId, ...dates },
    'identityId',
  );
  await add('authorizationPermissionSets', {
    id: 'perf-role',
    key,
    title: JSON.stringify('Performance role'),
    grants: '[]',
    ...dates,
  });
  await add('authorizationDefaultAccessRules', {
    id: 'perf-default',
    key,
    resourceType: 'database',
    resourceId: 'salesCustomers',
    actions: '[]',
    ...dates,
  });
  await add('agAgents', {
    id: agentId,
    name: 'Performance Agent',
    type: 'runner',
    source: 'system',
    status: 'disabled',
    ownerUserId: userId,
    ...dates,
  });
  await add('agConversations', {
    id: conversationId,
    userId,
    agentId,
    title: 'Performance conversation',
    titleSource: 'user',
    category: 'chat',
    source: 'panel',
    lastMessageAt: stamp,
    ...dates,
  });
  const skill = {
    name: 'perf-skill',
    description: 'Read the sales baseline.',
    createdById: userId,
  };
  await add('agSkills', { id: skillId, slug: skill.name, ...skill, ...dates });
  await add('agSkillVersions', {
    id: 'perf-skill-v1',
    skillId,
    version: 1,
    ...skill,
    content: skill.description,
    manifest: '[]',
    contentHash: digest(skill.description),
    createdAt: stamp,
  });
  await add('userInvitations', {
    id: invitationId,
    email: 'perf-invite@example.invalid',
    invitedById: userId,
    tokenHash: digest(token),
    status: 'pending',
    roleScopes: '{}',
    summary: '[]',
    data: '{}',
    expiresAt: '2099-01-01T00:00:00.000Z',
    ...dates,
  });

  return {
    manifest: {
      seed,
      counts,
      identities: [
        { id: userId, role: 'root' },
        { id: identityId, kind: 'service' },
      ],
      projects: [],
      entities: {
        salesCustomers: rows.salesCustomers.map(({ id }) => ({ id })),
        salesOpportunities: rows.salesOpportunities.map(
          ({ id, customerId }) => ({ id, customerId }),
        ),
        salesFollowUps: rows.salesFollowUps.map(({ id, opportunityId }) => ({
          id,
          opportunityId,
        })),
        userInvitations: [{ id: invitationId, invitedById: userId }],
        agAgents: [{ id: agentId, ownerUserId: userId }],
        agConversations: [{ id: conversationId, userId, agentId }],
        agSkills: [{ id: skillId, createdById: userId }],
        agSkillVersions: [{ id: 'perf-skill-v1', skillId, version: 1 }],
        authorizationPermissionSets: [{ id: 'perf-role', key }],
        authorizationDefaultAccessRules: [
          { id: 'perf-default', key, resourceId: 'salesCustomers' },
        ],
        apikey: [
          { id: keyId, referenceId: userId },
          { id: 'perf-system-key', referenceId: identityId },
        ],
        apiKeySystemKeys: [
          {
            id: identityId,
            identityId,
            keyId: 'perf-system-key',
            ownerId: userId,
          },
        ],
      },
    },
    parameters: {
      params: {
        userId,
        key,
        keyId,
        identityId,
        conversationId,
        skillId,
        token,
        entryId: 'auth',
        id: opportunity(0),
        customerId: customer(0),
        opportunityId: opportunity(0),
        followUpId: id('follow-up', 0),
      },
      missing: {},
      routes: {
        '/invite/:token': ['token'],
        '/chat/:conversationId': ['conversationId'],
        '/settings/users/:userId': ['userId'],
        '/settings/users/:userId/edit': ['userId'],
        '/settings/roles/:key/edit': ['key'],
        '/settings/default-access/:key/edit': ['key'],
        '/me/api-keys/:keyId': ['keyId'],
        '/settings/api-keys/:identityId': ['identityId'],
        '/settings/skills/:skillId': ['skillId'],
        '/settings/capabilities/:entryId': ['entryId'],
        '/api/portals/sales/opportunities/:id/followUps': ['id'],
      },
      notes: {
        entryId:
          'Legacy capability URLs redirect to Settings / Plugins without reading an entry.',
      },
    },
  };
}
