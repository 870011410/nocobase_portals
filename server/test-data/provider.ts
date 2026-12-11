import { createHmac, randomUUID } from 'node:crypto';
import { mkdir, realpath, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Application } from '@nocobase/app-server/application';
import { loggingToken } from '@nocobase/app-server/logging';
import { secretsServiceToken } from '@nocobase/app-server/secrets';
import { databaseManagerToken } from '@nocobase/db';
import { ServiceProvider } from '@nocobase/service-provider';

const loopback = (host: unknown) =>
  ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(String(host));

export default class PerformanceDataProvider extends ServiceProvider<Application> {
  readonly name = 'app/performance-data';
  override async ready() {
    const { config, paths, container } = this.app;
    const mode = config.get('app.testData');
    if (mode === undefined) return;
    if (mode !== 'perf')
      throw new Error('APP_TEST_DATA must be perf or omitted');
    const origin = new URL(String(config.get('app.publicOrigin')));
    if (
      !loopback(origin.hostname) ||
      !loopback(config.get('server.host')) ||
      config.get('app.sampleData')
    ) {
      throw new Error(
        'Performance fixtures require loopback and disabled samples',
      );
    }
    const storage = await realpath(paths.storage());
    if (
      path.basename(storage) !== 'perf-workspace' ||
      config.get('drive.default') !== 'local' ||
      config.get('drive.disks.local.driver') !== 'fs' ||
      (await realpath(String(config.get('drive.disks.local.location')))) !==
        storage
    ) {
      throw new Error(
        'Use dedicated local filesystem storage named perf-workspace',
      );
    }
    for (const [section, adapter] of [
      ['jobs', 'memory'],
      ['queue', 'inMemory'],
      ['messageBroker', 'inMemory'],
    ]) {
      if (
        (config.get(section + '.default') ?? 'memory') !== 'memory' ||
        config.get(section + '.backends.memory.adapter') !== adapter
      )
        throw new Error('Performance fixtures require local ' + section);
    }
    const db = config.get<{
      dialect: string;
      filename?: string;
      host?: string;
      database?: string;
    }>('database.connections.main');
    const filename = db?.database ?? db?.filename;
    const sqlite =
      db?.dialect === 'sqlite' &&
      filename &&
      (await realpath(path.resolve(storage, filename))) ===
        path.join(storage, 'database.sqlite');
    const postgres =
      db?.dialect === 'postgres' &&
      loopback(db.host) &&
      /^perf_[a-z0-9_]+$/.test(db.database ?? '');
    if ((!sqlite && !postgres) || config.get('database.default') !== 'main')
      throw new Error('Use dedicated local performance database');
    const directory = paths.storage('performance');
    await mkdir(directory, { recursive: true, mode: 0o700 });
    if ((await realpath(directory)) !== path.join(storage, 'performance'))
      throw new Error('Performance output must be local');
    const started = Date.now();
    const { generatePerformance } = await import('./perf/index.js');
    const secret = container
      .resolve(secretsServiceToken)
      .keyring('performance/invitation')[0].value;
    const token = createHmac('sha256', secret)
      .update('perf-invitation')
      .digest('base64url');
    const { manifest, parameters } = await container
      .resolve(databaseManagerToken)
      .connection()
      .transaction((db) => generatePerformance(db, token));
    for (const [name, data] of [
      ['params.json', parameters],
      ['manifest.json', manifest],
    ] as const) {
      const temporary = path.join(directory, randomUUID());
      await writeFile(temporary, JSON.stringify(data) + '\n', {
        flag: 'wx',
        mode: 0o600,
      });
      await rename(temporary, path.join(directory, name));
    }
    container
      .resolve(loggingToken)
      .getLogger('performance-data')
      .info(
        `Performance fixtures in ${Date.now() - started}ms: ${JSON.stringify(manifest.counts)}; performance/{manifest,params}.json`,
      );
  }
}
