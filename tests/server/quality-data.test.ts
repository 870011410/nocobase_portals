import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createTestAppConfig } from '@nocobase/app-testing/server';
import { databaseManagerToken } from '@nocobase/db';
import { expect, it } from 'vitest';
import { createStandaloneServer } from '../../server/standalone.js';
import type { generateQuality } from '../../server/test-data/quality/index.js';

it('recreates the permission manifest and enforces its built-in controls', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'permission-'));
  const storage = path.join(dir, 'quality-workspace');
  const origin = 'http://127.0.0.1:13000';
  const password = randomBytes(24).toString('hex');
  const config = await createTestAppConfig({
    config: {
      app: { publicOrigin: origin },
      database: {
        connections: {
          main: {
            dialect: 'sqlite',
            database: path.join(storage, 'database.sqlite'),
          },
        },
      },
      secrets: {
        keys: [{ version: 1, key: randomBytes(32).toString('base64') }],
      },
      users: {
        initialAdmin: {
          username: 'fixtureadmin',
          email: 'admin@example.invalid',
          password: randomBytes(24).toString('hex'),
        },
      },
    },
  });
  const start = (env: Record<string, string>) =>
    createStandaloneServer({
      viteDevUrl: false,
      configPath: config.path,
      env: { APP_STORAGE_DIR: storage, ...env },
    });
  const manifest = () =>
    readFile(path.join(storage, 'quality', 'manifest.json'), 'utf8');
  const env = { APP_TEST_DATA: 'quality', QUALITY_SEED_PASSWORD: password };
  try {
    const ordinary = await start({});
    await ordinary.close();
    await expect(manifest()).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(
      start({ ...env, APP_PUBLIC_ORIGIN: 'https://example.invalid' }),
    ).rejects.toThrow(/loopback/);
    await expect(manifest()).rejects.toMatchObject({ code: 'ENOENT' });
    const first = await start(env);
    let original: string;
    try {
      original = await manifest();
    } finally {
      await first.close();
    }
    const server = await start(env);
    try {
      expect(await manifest()).toBe(original);
      const data: Awaited<ReturnType<typeof generateQuality>> =
        JSON.parse(original);
      const get = (route: string, cookie = '') =>
        server.fetch(
          new Request(origin + '/main' + route, { headers: { cookie } }),
        );
      const cookies = new Map<string, string>();
      for (const { key, signIn } of data.identities) {
        const res = await server.fetch(
          new Request(origin + '/main/api/auth/sign-in/username', {
            method: 'POST',
            headers: { 'content-type': 'application/json', origin },
            body: JSON.stringify({ ...signIn, password }),
          }),
        );
        expect({ key, status: res.status }).toEqual({ key, status: 200 });
        cookies.set(
          key,
          res.headers
            .getSetCookie()
            .map((c) => c.split(';')[0])
            .join('; '),
        );
      }
      for (const item of data.declarations.filter(
        (d) => d.action && d.on.every((op) => op.startsWith('GET ')),
      )) {
        const reader = data.identities.find((i) =>
          i.grants.includes(item.action!),
        )!;
        for (const operation of item.on) {
          const bindings =
            data.bindings.paths[operation] ??
            data.bindings.paths[operation.slice(4)] ??
            {};
          const route = operation
            .slice(4)
            .replace(/\{(\w+)\}/g, (_, name: string) => String(bindings[name]));
          expect((await get(route, cookies.get(reader.key))).status).toBe(200);
          expect((await get(route, cookies.get('ordinary'))).status).toBe(403);
          expect((await get(route)).status).toBe(401);
        }
      }
      for (const owner of ['ordinary', 'accountreader']) {
        for (const [route, marker] of [
          ['/api/users/me/preferences', 'Quality-Preference-'],
          ['/api/notificationInApp/messages', 'Quality-Inbox-'],
        ]) {
          const response = await get(route!, cookies.get(owner));
          expect(response.status).toBe(200);
          const body = await response.text();
          expect(body).toContain(marker + owner);
          expect(body).not.toContain(
            marker + (owner === 'ordinary' ? 'accountreader' : 'ordinary'),
          );
        }
      }
      for (const { ownerId, keyId, messageId } of data.entities.personal) {
        const owner = data.identities.find(
          (identity) => identity.id === ownerId,
        )!.key;
        const other = owner === 'ordinary' ? 'accountreader' : 'ordinary';
        expect(
          (await get('/api/apiKeys/' + keyId, cookies.get(owner))).status,
        ).toBe(200);
        expect(
          (await get('/api/apiKeys/' + keyId, cookies.get(other))).status,
        ).toBe(404);
        const mark = (key: string) =>
          server.fetch(
            new Request(
              origin +
                '/main/api/notificationInApp/messages/' +
                messageId +
                '/markRead',
              {
                method: 'POST',
                headers: { origin, cookie: cookies.get(key)! },
              },
            ),
          );
        expect((await mark(other)).status).toBe(404);
        expect((await mark(owner)).status).toBe(200);
      }
      const workspace = await get(
        '/api/portals/sales/workspace',
        cookies.get('salesreader'),
      );
      expect(workspace.status).toBe(200);
      expect(await workspace.text()).toContain('Quality-Sales-B-Opportunity');
      await server.application.container
        .resolve(databaseManagerToken)
        .connection()
        .query.insertInto('salesCustomers')
        .values({ id: 'unrelated', name: 'Unrelated', company: 'Existing' })
        .execute();
    } finally {
      await server.close();
    }
    await expect(start(env)).rejects.toThrow(/Unrelated business rows/);
  } finally {
    await config.dispose();
    await rm(dir, { recursive: true, force: true });
  }
});
