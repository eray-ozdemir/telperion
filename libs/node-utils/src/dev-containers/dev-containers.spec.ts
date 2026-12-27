import type { SpawnSyncOptions } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { DevContainers } from './dev-containers';
import { DevContainersError } from './dev-containers-error';

// `docker` is played by a script that tells what it got: these specs need no Docker
jest.mock('node:child_process', () => {
  const actual = jest.requireActual('node:child_process');
  const docker = `
    const args = process.argv.slice(1);
    const input = require('fs').readFileSync(0, 'utf8');
    if (args.includes('fail')) { console.log('half'); console.error('no such table'); process.exit(3); }
    if (args.includes('hang')) { setTimeout(() => {}, 60000); } else { console.log(JSON.stringify({ args, input, secret: process.env.SECRET })); }`;

  return {
    ...actual,
    spawnSync: (program: string, args: string[], options: SpawnSyncOptions) =>
      program === 'docker' ? actual.spawnSync(process.execPath, ['-e', docker, '--', ...args], options) : actual.spawnSync(program, args, options),
  };
});

const item = (container: string | null) => ({ url: 'http://localhost:4010', host: 'localhost:4010', ports: [{ host: 4010, container: 3000 }], running: container !== null, container });
const info = (api: string | null = 'shop-main-api-app-1') => ({
  name: 'shop',
  checkout: 'main',
  path: '/work/shop',
  slot: 1,
  endpoints: { api: { target: 'api', url: 'https://api.example.com', check: '/health', proxy: 'shop-api-pc' }, 'admin-api': { target: 'api', url: 'https://admin.api.example.com', check: '/', proxy: 'shop-admin-api-pc' } },
  apps: { api: { ...item(api), debugPorts: [] } },
  services: { postgres: item('shop-postgres-1') },
});

describe('DevContainers', () => {
  const folder = mkdtempSync(join(tmpdir(), 'dev-containers-spec-'));
  const bootstrap = join(folder, 'dev.mjs');
  const answer = (value: object) => writeFileSync(join(folder, 'info.json'), JSON.stringify(value));
  const reads = () => readFileSync(join(folder, 'reads'), 'utf8').length;
  const failure = (action: () => unknown): DevContainersError => {
    try {
      action();
    } catch (error) {
      return error as DevContainersError;
    }

    throw new Error('It did not fail');
  };

  beforeEach(() => {
    answer(info());
    writeFileSync(join(folder, 'reads'), '');
    writeFileSync(
      bootstrap,
      `import { appendFileSync, readFileSync } from 'node:fs';
       appendFileSync(new URL('./reads', import.meta.url), '.');
       if (process.argv[2] !== 'info') process.exit(9);
       console.error('Using a local image');
       console.log(readFileSync(new URL('./info.json', import.meta.url), 'utf8'));`,
    );
  });
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  it('gives the addresses of apps, and of further subdomains', () => {
    const dev = DevContainers.read(bootstrap);

    expect(dev.info.slot).toBe(1);
    expect([dev.url('api'), dev.url('admin-api')]).toEqual(['https://api.example.com', 'https://admin.api.example.com']);
    expect(() => dev.url('web')).toThrow('web is no address of shop. There are: api, admin-api');
    expect(() => dev.url('toString')).toThrow(DevContainersError);
  });

  it('asks the CLI once, and runs commands with docker alone', () => {
    const dev = DevContainers.read(bootstrap);

    expect(JSON.parse(dev.exec('postgres', ['psql', '-tAc', 'SELECT 1'], { env: { SECRET: 'x' }, input: 'in' }))).toEqual({
      args: ['exec', '--interactive', '--env', 'SECRET', 'shop-postgres-1', 'psql', '-tAc', 'SELECT 1'],
      input: 'in',
      secret: 'x',
    });
    dev.exec('api', ['true']);
    expect(reads()).toBe(1);
  });

  it('looks a container up again that did not run yet', () => {
    answer(info(null));

    const dev = DevContainers.read(bootstrap);

    expect(() => dev.container('api')).toThrow('api does not run in the environment of /work/shop');
    answer(info());
    expect([dev.container('api'), dev.container('api')]).toEqual(['shop-main-api-app-1', 'shop-main-api-app-1']);
    expect(reads()).toBe(3);
  });

  it('fails with what the command said, and without its arguments', () => {
    const error = failure(() => DevContainers.read(bootstrap).exec('postgres', ['psql', 'fail', 'a secret']));

    expect(error).toMatchObject({ name: 'DevContainersError', exitCode: 3, stdout: 'half\n', stderr: 'no such table\n' });
    expect(error.message).toBe('psql in postgres exited with code 3\nno such table');
  });

  it('ends a command after its timeout', () => {
    const error = failure(() => DevContainers.read(bootstrap).exec('postgres', ['hang'], { timeout: 500 }));

    expect(error.exitCode).toBeNull();
    expect(error.message).toContain('ETIMEDOUT');
  });

  it('says what the CLI says when there is no environment, and that an older one is too old', () => {
    answer({ ...info(), endpoints: undefined });
    expect(() => DevContainers.read(bootstrap)).toThrow('needs dev-containers 0.5 or later');

    writeFileSync(bootstrap, `console.error('This checkout has no address slot now.'); process.exitCode = 1;`);
    expect(() => DevContainers.read(bootstrap)).toThrow('This checkout has no address slot now.');
  });
});
