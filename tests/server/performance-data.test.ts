import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createTestAppConfig } from '@nocobase/app-testing/server';
import { databaseManagerToken } from '@nocobase/db';
import { expect, it } from 'vitest';
import { createStandaloneServer } from '../../server/standalone.js';

it('boots an empty workspace, resolves the invitation, repeats the baseline and refuses unrelated sales', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'sales-'));
  const storage = path.join(dir, 'perf-workspace');

  const secret = randomBytes(32).toString('base64url');
  const pg = process.env.NOCOBASE_TEST_DB_DIALECT === 'postgres';
  const config = await createTestAppConfig({
    config: {
      app: { publicOrigin: 'http://127.0.0.1:13000' },
      ...(!pg && {
        database: {
          connections: {
            main: {
              dialect: 'sqlite',
              database: path.join(storage, 'database.sqlite'),
            },
          },
        },
      }),
      secrets: {
        keys: [{ version: 1, key: randomBytes(32).toString('base64') }],
      },
      users: {
        initialAdmin: {
          username: 'perfadmin',
          email: 'admin@example.invalid',
          password: secret,
        },
      },
    },
  });
  const start = (mode?: string, env: Record<string, string> = {}) =>
    createStandaloneServer({
      viteDevUrl: false,
      configPath: config.path,
      env: {
        APP_STORAGE_DIR: storage,
        ...env,
        ...(mode ? { APP_TEST_DATA: mode } : {}),
      },
    });
  const file = (name: string) =>
    readFile(path.join(storage, 'performance', name), 'utf8');
  try {
    const plain = await start();
    try {
      const db = plain.application.container
        .resolve(databaseManagerToken)
        .connection();
      expect(
        await db.query.selectFrom('salesCustomers').select('id').execute(),
      ).toEqual([]);
    } finally {
      await plain.close();
    }
    await expect(file('manifest.json')).rejects.toMatchObject({
      code: 'ENOENT',
    });
    await expect(
      start('perf', { APP_PUBLIC_ORIGIN: 'https://example.invalid' }),
    ).rejects.toThrow(/loopback/);
    await expect(file('params.json')).rejects.toMatchObject({ code: 'ENOENT' });
    const first = await start('perf');
    try {
      const { params } = JSON.parse(await file('params.json'));
      const invite = await first.fetch(
        new Request('http://127.0.0.1/main/api/users/invitations/lookup', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ token: params.token }),
        }),
      );
      expect(invite.status).toBe(200);
      expect(await invite.text()).toContain('perf-invite@example.invalid');
      const endpoint = 'http://127.0.0.1/main/api/';
      const login = await first.fetch(
        new Request(endpoint + 'auth/sign-in/username', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ username: 'perfadmin', password: secret }),
        }),
      );
      expect(login.status).toBe(200);
      const cookie = login.headers
        .getSetCookie()
        .map((h) => h.split(';')[0])
        .join('; ');
      for (const resource of [
        'users/' + params.userId,
        'authorization/permissionSets/' + params.key,
        'authorization/defaultAccess',
        'agents/conversations/' + params.conversationId,
        'agents/skills/' + params.skillId,
        'apiKeys/' + params.keyId,
        'systemApiKeys/' + params.identityId,
        'portals/sales/opportunities/' + params.opportunityId + '/followUps',
      ]) {
        const result = await first.fetch(
          new Request(endpoint + resource, { headers: { cookie } }),
        );
        expect({ resource, status: result.status }).toEqual({
          resource,
          status: 200,
        });
        if (resource.endsWith('/followUps'))
          expect(await result.text()).toContain(params.followUpId);
        if (resource === 'authorization/defaultAccess')
          expect(await result.text()).toContain(params.key);
      }
      const db = first.application.container
        .resolve(databaseManagerToken)
        .connection();
      const { entities, counts } = JSON.parse(await file('manifest.json'));
      for (const [table, columns] of Object.entries({
        salesCustomers: ['id'],
        salesOpportunities: ['id', 'customerId'],
        salesFollowUps: ['id', 'opportunityId'],
      })) {
        const records = await db.query
          .selectFrom(table)
          .select(columns)
          .orderBy('id')
          .execute();
        expect(records).toHaveLength(counts[table]);
        expect(records).toEqual(
          entities[table].sort((a: { id: string }, b: { id: string }) =>
            a.id < b.id ? -1 : 1,
          ),
        );
      }
    } finally {
      await first.close();
    }
    const before = await Promise.all([
      file('manifest.json'),
      file('params.json'),
    ]);
    const second = await start('perf');
    try {
      expect(
        await Promise.all([file('manifest.json'), file('params.json')]),
      ).toEqual(before);
      const db = second.application.container
        .resolve(databaseManagerToken)
        .connection();
      await db.query
        .deleteFrom('salesFollowUps')
        .where('id', '=', JSON.parse(before[1]).params.followUpId)
        .execute();
      await db.query
        .insertInto('salesCustomers')
        .values({ id: 'unrelated', name: 'Other', company: 'Other' })
        .execute();
    } finally {
      await second.close();
    }
    await expect(start('perf')).rejects.toThrow(/Unrelated business data/);
    const refused = await start();
    try {
      const db = refused.application.container
        .resolve(databaseManagerToken)
        .connection();
      expect(
        await db.query
          .selectFrom('salesFollowUps')
          .select('id')
          .where('id', '=', JSON.parse(before[1]).params.followUpId)
          .execute(),
      ).toEqual([]);
    } finally {
      await refused.close();
    }
  } finally {
    await config.dispose();
    await rm(dir, { recursive: true, force: true });
  }
}, 120000);
