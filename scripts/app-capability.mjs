// This file also ships in the generated application. Only Node built-ins are available before installation.
import { createHash, randomUUID } from 'node:crypto';
import {
  lstat,
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, isDeepStrictEqual } from 'node:util';

const edition = '@nocobase/app-template-enterprise';
const legacy = new Map(
  ['multi-app', 'sub-app', 'multi-portal'].map((name) => [
    '@nocobase/app-template-' + name,
    name,
  ]),
);
const rootOfScript = fileURLToPath(new URL('..', import.meta.url));
const databaseTask = /^database\/[^/]+\/(migrations|seeds)\//u;
const digest = (buffer) =>
  buffer === null ? null : createHash('sha256').update(buffer).digest('hex');
const json = async (file) => JSON.parse(await readFile(file, 'utf8'));
const empty = { files: {}, dependencies: {}, devDependencies: {} };
const sourceDirectories = [
  'client',
  'server',
  'cli',
  'tests',
  '.agents/rules',
  'scripts',
  'ai',
  'public',
];
const buildFiles = [
  'AGENTS.md',
  'CLAUDE.md',
  'README.md',
  'README.MD',
  'config.example.yml',
  'components.json',
  'database/tsconfig.json',
  'Dockerfile',
  'Dockerfile.dockerignore',
  'ecosystem.config.js',
  'eslint.config.js',
  'index.html',
  'oxlint.config.ts',
  'playwright.config.ts',
  'tailwind.config.mjs',
  'tsconfig.json',
  'tsconfig.node.json',
  'tsconfig.server.json',
  'vite.config.ts',
  'vitest.config.ts',
];
const ownedSource = (name) =>
  buildFiles.includes(name) ||
  databaseTask.test(name) ||
  sourceDirectories.some((dir) => name.startsWith(dir + '/'));
const namespaceFiles = new Set([
  'client/runtime.ts',
  'client/service-provider.ts',
  'server/providers/app-example.ts',
]);

async function fileContents(root, name) {
  if (
    path.isAbsolute(name) ||
    name.split(/[\\/]/u).some((s) => !s || s === '.' || s === '..')
  )
    throw new Error('Invalid source path: ' + name);
  let file = root;
  for (const part of name.split('/')) {
    file = path.join(file, part);
    try {
      if ((await lstat(file)).isSymbolicLink())
        throw new Error('Refusing to follow a symbolic link: ' + file);
    } catch (e) {
      if (e.code === 'ENOENT') return null;
      throw e;
    }
  }
  return readFile(file);
}

async function blob(distribution, hash) {
  if (hash === null) return null;
  if (!/^[a-f0-9]{64}$/u.test(hash))
    throw new Error('Invalid preset content digest.');
  const contents = await fileContents(distribution, 'presets/content/' + hash);
  if (digest(contents) !== hash)
    throw new Error('Preset content does not match its digest: ' + hash);
  return contents;
}

function namespace(contents, name, from, to) {
  return contents && namespaceFiles.has(name)
    ? Buffer.from(contents.toString().replaceAll(from, to))
    : contents;
}

function mergeField(current, original, desired, name, conflicts) {
  if (
    isDeepStrictEqual(current, desired) ||
    isDeepStrictEqual(original, desired)
  )
    return current;
  if (isDeepStrictEqual(current, original)) return desired;
  conflicts.push(name);
  return current;
}

async function readPreset(distribution, list, key) {
  if (!key) return empty;
  if (!list.includes(key) || !/^[a-z+-]+$/u.test(key))
    throw new Error('Unsupported capability combination: ' + key);
  const descriptor = await json(
    path.join(distribution, 'presets', key + '.json'),
  );
  if (descriptor.format !== 1) throw new Error('Unsupported preset format.');
  return descriptor;
}

async function listFiles(root, directory) {
  const entries = await readdir(path.join(root, directory), {
    recursive: true,
    withFileTypes: true,
  }).catch((e) => {
    if (e.code === 'ENOENT') return [];
    throw e;
  });
  return entries
    .filter((item) => item.isFile())
    .map((item) =>
      path
        .relative(root, path.join(item.parentPath, item.name))
        .split(path.sep)
        .join('/'),
    );
}

// The unpacked Enterprise release that generated the project, to compare the project against.
async function readPrior(from, target, enterprise) {
  const manifest = await json(path.join(from, 'package.json'));
  const sameRelease =
    target.nocobase?.defaultTemplateVersion ===
    enterprise.nocobase?.defaultTemplateVersion;
  // A repeat of the completed scenario migration still names the original archive.
  if (sameRelease && legacy.has(manifest.name)) return null;
  if (manifest.name !== edition)
    throw new Error(
      '--from must be the unpacked Enterprise release that generated this project, not ' +
        manifest.name +
        '.',
    );
  // A project that records the new release is already upgraded: the new preset is its baseline, so an
  // older release passed again changes nothing and does not turn later edits into conflicts.
  if (sameRelease) return null;
  const base = await json(path.join(from, 'presets/base.json')).catch((e) => {
    if (e.code === 'ENOENT') return {};
    throw e;
  });
  const list = base.nocobase?.presets;
  if (!Array.isArray(list))
    throw new Error(
      'Supply --from with the unpacked Enterprise release that generated this project, which has application capabilities.',
    );
  if (
    ![manifest.version, manifest.nocobase?.defaultTemplateVersion].includes(
      target.nocobase?.defaultTemplateVersion,
    )
  )
    throw new Error(
      'The original Enterprise package and version must match the project.',
    );
  return { base, list };
}

async function readScenarioRelease(from, fromVersion, target, capability) {
  const recorded = target.nocobase.defaultTemplateVersion;
  // Main's standalone packages used the same marker across several releases.
  const sharedMarker =
    capability === 'multi-app' && recorded === '0.1.0-beta.0';
  if (sharedMarker && !fromVersion)
    throw new Error(
      'Verify the original Main release and supply it with --from-version.',
    );
  const manifest = await json(path.join(from, 'package.json'));
  if (
    manifest.name !== target.nocobase.templatePackage ||
    manifest.version !== (fromVersion ?? recorded) ||
    (manifest.version !== recorded &&
      !(sharedMarker && manifest.nocobase?.defaultTemplateVersion === recorded))
  )
    throw new Error(
      'The original template package and version must match the project.',
    );
  return manifest;
}

export async function enableCapability({
  app,
  capability,
  from,
  fromVersion,
  keep = [],
  distribution = rootOfScript,
  dryRun = true,
}) {
  const target = await json(path.join(app, 'package.json'));
  const enterprise = await json(path.join(distribution, 'presets/base.json'));
  const list = enterprise.nocobase?.presets;
  if (!Array.isArray(list))
    throw new Error(
      'Use an Enterprise distribution with application capabilities.',
    );
  const oldCapability = legacy.get(target.nocobase?.templatePackage);
  if (oldCapability && !from)
    throw new Error(
      'Supply --from with the original unpacked template for this project.',
    );
  const old = oldCapability
    ? await readScenarioRelease(from, fromVersion, target, oldCapability)
    : undefined;
  if (!old && target.nocobase?.edition !== 'enterprise')
    throw new Error('Application capabilities require the Enterprise edition.');
  // An Enterprise project upgrades from the Enterprise release that generated it.
  const prior = !old && from ? await readPrior(from, target, enterprise) : null;
  const previous = target.nocobase?.capabilities ?? [];
  const selections = new Set([
    ...previous,
    ...(oldCapability ? [oldCapability] : []),
    capability,
  ]);
  const key = ['multi-app', 'sub-app', 'multi-portal']
    .filter((x) => selections.has(x))
    .join('+');
  if (
    !list.includes(capability) ||
    !['multi-app', 'sub-app', 'multi-portal'].includes(capability)
  )
    throw new Error('Unknown capability: ' + capability);
  const preset = await readPreset(distribution, list, key);
  // The state the project was generated from: the previous release's preset when upgrading, else this release's.
  const before = prior
    ? await readPreset(from, prior.list, previous.join('+'))
    : await readPreset(distribution, list, previous.join('+'));
  const conflicts = [],
    edits = [],
    kept = [];
  const paths = new Set([
    ...Object.keys(before.files),
    ...Object.keys(preset.files),
  ]);
  if (old) {
    for (const dir of [distribution, from]) {
      for (const root of sourceDirectories)
        for (const name of await listFiles(dir, root)) paths.add(name);
      for (const file of buildFiles) {
        if (await fileContents(dir, file)) paths.add(file);
      }
    }
    // Add pending tasks from Enterprise while keeping the historical sources that may already have run.
    for (const name of await listFiles(distribution, 'database')) {
      if (databaseTask.test(name) && !(await fileContents(from, name)))
        paths.add(name);
    }
  }
  paths.delete('scripts/app-capability.mjs');
  // Earlier Main packages use README.md. Keep the project's spelling on case-insensitive filesystems too.
  const readmeName = async (root) => {
    const names = await readdir(root);
    return names.includes('README.MD') || !names.includes('README.md')
      ? 'README.MD'
      : 'README.md';
  };
  const targetReadme = await readmeName(app);
  const oldReadme = (old || prior) && (await readmeName(from));
  if (old) paths.delete('README.md');
  for (const name of paths) {
    if (!ownedSource(name)) throw new Error('Unexpected preset path: ' + name);
    const original = old
      ? namespace(
          await fileContents(from, name === 'README.MD' ? oldReadme : name),
          name,
          old.name,
          target.name,
        )
      : null;
    let beforeHash;
    if (old) beforeHash = digest(original);
    else if (prior)
      // A file the previous preset leaves alone is the previous release's own file.
      beforeHash = digest(
        namespace(
          before.files[name]
            ? await blob(from, before.files[name].after)
            : await fileContents(from, name === 'README.MD' ? oldReadme : name),
          name,
          edition,
          target.name,
        ),
      );
    else {
      const originalHash = before.files[name]
        ? before.files[name].after
        : preset.files[name]?.before;
      beforeHash = digest(
        namespace(
          await blob(distribution, originalHash),
          name,
          edition,
          target.name,
        ),
      );
    }
    let desired;
    if (preset.files[name])
      desired = await blob(distribution, preset.files[name].after);
    else if (old || prior) desired = await fileContents(distribution, name);
    else desired = await blob(distribution, before.files[name].before);
    desired = namespace(desired, name, edition, target.name);
    const desiredHash = digest(desired);
    if (beforeHash === desiredHash) continue;
    const destination = name === 'README.MD' ? targetReadme : name;
    const current = await fileContents(app, destination);
    const actual = digest(current);
    if (actual === desiredHash) continue;
    // The user has merged this file by hand and keeps the project's version.
    if (actual !== beforeHash && keep.includes(destination))
      kept.push(destination);
    else if (actual !== beforeHash) conflicts.push(destination);
    else
      edits.push({
        name: destination,
        contents: desired,
        before: beforeHash,
        after: desiredHash,
      });
  }
  const updated = structuredClone(target);
  // Keep drivers and packages promoted by config init or plugin register in production,
  // including plugins the application installed itself that Enterprise preinstalls as development dependencies.
  const retainedRuntime = old
    ? Object.keys(target.dependencies ?? {}).filter(
        (name) =>
          !Object.hasOwn(target.devDependencies ?? {}, name) &&
          (Object.hasOwn(old.devDependencies ?? {}, name) ||
            Object.hasOwn(enterprise.devDependencies ?? {}, name) ||
            name.startsWith('@nocobase/db-')),
      )
    : [];
  // Only a package the original template managed is reconciled in dependencies; an application's own entry stays as is.
  const managedRetained = new Set(
    retainedRuntime.filter(
      (name) =>
        Object.hasOwn(old.devDependencies ?? {}, name) ||
        Object.hasOwn(old.dependencies ?? {}, name) ||
        name.startsWith('@nocobase/db-'),
    ),
  );
  for (const section of ['dependencies', 'devDependencies']) {
    const original = old
      ? { ...old[section] }
      : {
          ...(prior?.base ?? enterprise)[section],
          ...before[section],
        };
    const desired = { ...enterprise[section], ...preset[section] };
    if (section === 'devDependencies')
      for (const name of Object.keys(preset.dependencies)) delete desired[name];
    for (const name of retainedRuntime) {
      if (section === 'dependencies') {
        if (!managedRetained.has(name)) continue;
        original[name] ??= old.devDependencies?.[name];
        desired[name] ??=
          enterprise.devDependencies[name] ?? target.dependencies[name];
      } else {
        delete original[name];
        delete desired[name];
      }
    }
    const managed = old
      ? [...Object.keys(original), ...Object.keys(desired)]
      : [
          ...Object.keys(preset.dependencies),
          ...Object.keys(preset.devDependencies),
          ...(prior
            ? [
                ...Object.keys(before.dependencies),
                ...Object.keys(before.devDependencies),
              ]
            : []),
        ];
    for (const name of new Set(managed)) {
      let expected = original[name];
      if (!old && section === 'devDependencies' && before.dependencies[name])
        expected = undefined;
      const value = mergeField(
        target[section]?.[name],
        expected,
        desired[name],
        section + '.' + name,
        conflicts,
      );
      updated[section] ??= {};
      if (value === undefined) delete updated[section][name];
      else updated[section][name] = value;
    }
  }
  // Main's CLI naming and auth configuration belong to the installed application.
  if (preset.cli && (oldCapability !== 'multi-app' || !target.nocobase.cli))
    updated.nocobase.cli = mergeField(
      target.nocobase.cli,
      old
        ? old.nocobase?.cli
        : (before.cli ?? (prior?.base ?? enterprise).nocobase.cli),
      preset.cli,
      'nocobase.cli',
      conflicts,
    );
  Object.assign(updated.nocobase, {
    edition: 'enterprise',
    templatePackage: edition,
    capabilities: key.split('+'),
  });
  if (old) {
    for (const name of [
      'scripts/app-capability.mjs',
      ...(await listFiles(distribution, 'presets')),
    ]) {
      const desired = await fileContents(distribution, name);
      const current = await fileContents(app, name);
      if (digest(current) === digest(desired)) continue;
      if (current) conflicts.push(name);
      else edits.push({ name, contents: desired, before: null, tool: true });
    }
    for (const field of ['packageManager', 'files']) {
      const value = mergeField(
        target[field],
        old[field],
        enterprise[field],
        field,
        conflicts,
      );
      if (value !== undefined) updated[field] = value;
    }
    updated.scripts ??= {};
    for (const name of new Set([
      ...Object.keys(old.scripts ?? {}),
      ...Object.keys(enterprise.scripts),
    ])) {
      const value = mergeField(
        target.scripts?.[name],
        old.scripts?.[name],
        enterprise.scripts[name],
        'scripts.' + name,
        conflicts,
      );
      if (value === undefined) delete updated.scripts[name];
      else updated.scripts[name] = value;
    }
    for (const field of [
      'defaultTemplateVersion',
      'upstreamTemplateVersion',
      'upstreamTemplateCommit',
      'presets',
    ])
      updated.nocobase[field] = enterprise.nocobase[field];
  }
  if (prior) {
    // The project's copy of the tool and its presets follow the release, unless the project changed them.
    for (const name of new Set([
      'scripts/app-capability.mjs',
      ...(await listFiles(from, 'presets')),
      ...(await listFiles(distribution, 'presets')),
    ])) {
      const original = await fileContents(from, name);
      const desired = await fileContents(distribution, name);
      const current = await fileContents(app, name);
      if (digest(current) === digest(desired)) continue;
      if (current && digest(current) !== digest(original)) conflicts.push(name);
      else
        edits.push({
          name,
          contents: desired,
          before: digest(original),
          after: digest(desired),
          tool: true,
        });
    }
    for (const field of [
      'defaultTemplateVersion',
      'upstreamTemplateVersion',
      'upstreamTemplateCommit',
      'presets',
    ])
      updated.nocobase[field] = enterprise.nocobase[field];
  }
  const stray = keep.filter((name) => !kept.includes(name));
  if (stray.length)
    throw new Error(
      '--keep names files that are not conflicts of this migration: ' +
        stray.join(', '),
    );
  if (!isDeepStrictEqual(updated, target))
    edits.push({
      name: 'package.json',
      contents: Buffer.from(JSON.stringify(updated, null, 2) + '\n'),
    });
  if (!dryRun && !conflicts.length) {
    for (const { name, contents } of edits) {
      const dest = path.join(app, name);
      if (contents === null) await rm(dest, { force: true });
      else {
        await mkdir(path.dirname(dest), { recursive: true });
        const tmp = dest + '.' + randomUUID() + '.tmp';
        try {
          await writeFile(tmp, contents, { flag: 'wx' });
          await rename(tmp, dest);
        } finally {
          await rm(tmp, { force: true });
        }
      }
    }
  }
  const created = [],
    deleted = [];
  const updatedFiles = [];
  // The tool and its presets are listed apart from the project's own files.
  const owned = edits.filter(({ tool }) => !tool);
  for (const edit of owned) {
    if (edit.contents === null) deleted.push(edit.name);
    else if (edit.before === null) created.push(edit.name);
    else updatedFiles.push(edit.name);
  }
  // A deleted file whose contents reappear under another name was renamed.
  const renamed = [];
  const moved = new Set();
  for (const gone of owned.filter(({ contents }) => contents === null)) {
    const to = owned.find(
      ({ name, before, after }) =>
        before === null && after === gone.before && !moved.has(name),
    );
    if (!to) continue;
    moved.add(to.name);
    renamed.push({ from: gone.name, to: to.name });
  }
  return {
    preset: key,
    dryRun,
    conflicts,
    kept,
    files: edits.map(({ name }) => name),
    created,
    updated: updatedFiles,
    deleted,
    renamed,
    tool: edits.filter(({ tool }) => tool).map(({ name }) => name),
  };
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      app: { type: 'string' },
      from: { type: 'string' },
      'from-version': { type: 'string' },
      keep: { type: 'string', multiple: true },
      apply: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
    },
  });
  if (
    positionals.length !== 1 ||
    (values.apply && values['dry-run']) ||
    (values['from-version'] && !values.from) ||
    (values.keep && !values.from)
  )
    throw new Error(
      'Usage: app-capability.mjs <multi-app|sub-app|multi-portal> [--app directory] [--from unpacked-template [--from-version version] [--keep file]...] [--dry-run | --apply]',
    );
  const app = path.resolve(values.app ?? '.');
  const lock = path.join(app, '.nocobase-capability.lock');
  if (values.apply) await mkdir(lock);
  try {
    const result = await enableCapability({
      app,
      capability: positionals[0],
      from: values.from && path.resolve(values.from),
      fromVersion: values['from-version'],
      keep: values.keep,
      dryRun: !values.apply,
    });
    console.log(JSON.stringify(result, null, 2));
    if (result.conflicts.length) process.exitCode = 1;
  } finally {
    if (values.apply) await rm(lock, { recursive: true, force: true });
  }
}
