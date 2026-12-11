import { randomUUID } from 'node:crypto';
import { mkdir, realpath, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Application } from '@nocobase/app-server/application';
import { loggingToken } from '@nocobase/app-server/logging';
import { databaseManagerToken } from '@nocobase/db';
import { ServiceProvider } from '@nocobase/service-provider';

const loopback = (host: unknown) =>
  ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(String(host));

export default class QualityDataProvider extends ServiceProvider<Application> {
  readonly name = 'app/quality-data';
  override async ready() {
    const { config, paths, container } = this.app;
    const mode = config.get('app.testData');
    if (mode === undefined) return;
    if (mode !== 'quality')
      throw new Error('APP_TEST_DATA must be quality or omitted');
    const origin = new URL(String(config.get('app.publicOrigin')));
    if (
      !loopback(origin.hostname) ||
      !loopback(config.get('server.host')) ||
      config.get('app.sampleData')
    ) {
      throw new Error('Quality fixtures require loopback and disabled samples');
    }
    const storage = await realpath(paths.storage());
    if (
      path.basename(storage) !== 'quality-workspace' ||
      config.get('drive.default') !== 'local' ||
      config.get('drive.disks.local.driver') !== 'fs' ||
      (await realpath(String(config.get('drive.disks.local.location')))) !==
        storage
    ) {
      throw new Error(
        'Use dedicated local filesystem storage named quality-workspace',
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
        throw new Error('Quality fixtures require local ' + section);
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
    const localDatabase =
      (db?.dialect === 'postgres' || db?.dialect === 'mysql') &&
      loopback(db.host) &&
      /^quality_[a-z0-9_]+$/.test(db.database ?? '');
    if (
      (!sqlite && !localDatabase) ||
      config.get('database.default') !== 'main'
    )
      throw new Error('Use dedicated local quality database');
    const directory = paths.storage('quality');
    await mkdir(directory, { recursive: true, mode: 0o700 });
    if ((await realpath(directory)) !== path.join(storage, 'quality'))
      throw new Error('Quality output must be local');
    const started = Date.now();
    const password = config.get<string>('app.qualitySeedPassword');
    if (!password || password.length < 12 || password.length > 128)
      throw new Error('Set QUALITY_SEED_PASSWORD to 12–128 characters');
    const { generateQuality } = await import('./quality/index.js');
    const manifest = await container
      .resolve(databaseManagerToken)
      .connection()
      .transaction((db) => generateQuality(db, password));
    const temporary = path.join(directory, randomUUID());
    await writeFile(temporary, JSON.stringify(manifest) + '\n', {
      flag: 'wx',
      mode: 0o600,
    });
    await rename(temporary, path.join(directory, 'manifest.json'));
    container
      .resolve(loggingToken)
      .getLogger('quality-data')
      .info(
        `Quality fixtures in ${Date.now() - started}ms: ${manifest.identities.length} identities, ${manifest.protected.length} protected entries; quality/manifest.json`,
      );
  }
}
