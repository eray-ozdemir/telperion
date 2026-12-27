import { spawnSync } from 'node:child_process';

import { DevContainersError } from './dev-containers-error';
import type { DevContainersInfo } from './dev-containers-info';

/** Options of {@link DevContainers.exec} */
export interface DevContainersExecOptions {
  /** Variables for the command */
  readonly env?: Readonly<Record<string, string>>;
  /** What the command reads from its stdin; empty by default */
  readonly input?: string;
  /** Milliseconds until the command is ended; none by default */
  readonly timeout?: number;
}

/**
 * #### Dev Containers
 *
 * The environment of this checkout, for end-to-end tests and scripts of a project that runs in
 * [dev-containers](https://github.com/telperiontech/telperion/tree/main/apps/dev-containers) 0.5 or later: its addresses,
 * its containers, and commands in them. Container names and ports differ from checkout to checkout, so nothing here is
 * written down in the project.
 *
 * ```typescript
 * import { DevContainers } from '@telperion/node-utils/dev-containers';
 *
 * const dev = DevContainers.read('.workspace/dev.mjs');
 *
 * await page.goto(dev.url('web')); // https://pc.alice.dev.shop.example.com, or http://localhost:4000
 * const count = dev.exec('postgres', ['psql', '-U', 'admin', '-d', 'shop', '-tAc', 'SELECT count(*) FROM orders']);
 * ```
 *
 * Reading asks the project's CLI once, which takes a moment; what it said is kept. `exec` then goes straight to Docker, so
 * it is fast enough for a query in every test.
 *
 * Everything is synchronous, so that addresses can be constants of a test's module. For a command whose output is
 * streamed, or that must not block, give `container` to `runProcess` or `spawnLines`:
 *
 * ```typescript
 * await runProcess('docker', ['exec', dev.container('api'), 'node', 'dist/cli.js', 'migrate']);
 * ```
 */
export class DevContainers {
  /** Room for the output of a command, instead of Node's 1 MiB */
  static readonly #MAX_OUTPUT = 256 * 1024 * 1024;

  /** What the CLI said when it was read: addresses, ports, slot and Compose projects */
  readonly info: DevContainersInfo;

  readonly #bootstrap: string;
  readonly #containers: Map<string, string>;

  private constructor(bootstrap: string, info: DevContainersInfo) {
    this.#bootstrap = bootstrap;
    this.info = info;
    this.#containers = DevContainers.#running(info);
  }

  /**
   * Asks the CLI for the environment of the checkout that the bootstrap file is in.
   *
   * @param bootstrap The path of the project's bootstrap file, absolute or from the working directory
   * @throws DevContainersError when the checkout has no address slot (nothing of it was started yet), with what the CLI says
   */
  static read(bootstrap: string): DevContainers {
    return new DevContainers(bootstrap, DevContainers.#info(bootstrap));
  }

  /**
   * The address of an app or service, or of a further subdomain of one, for a browser; without a slash at the end.
   *
   * @param name As in `dev-containers.json`; `admin-api` for the further subdomain `admin.api`
   */
  url(name: string): string {
    const endpoint = Object.hasOwn(this.info.endpoints, name) ? this.info.endpoints[name] : undefined;

    if (!endpoint) {
      throw new DevContainersError(`${name} is no address of ${this.info.name}. There are: ${Object.keys(this.info.endpoints).join(', ')}`);
    }

    return endpoint.url;
  }

  /**
   * The name of the running container of an app or service. It is kept: a container has the same name after a restart. One
   * that did not run yet is looked up again.
   *
   * @param name As in `dev-containers.json`
   * @throws DevContainersError when it does not run
   */
  container(name: string): string {
    if (!this.#containers.has(name)) {
      DevContainers.#running(DevContainers.#info(this.#bootstrap)).forEach((container, key) => this.#containers.set(key, container));
    }

    const container = this.#containers.get(name);

    if (!container) {
      throw new DevContainersError(`${name} does not run in the environment of ${this.info.path}. The "infra" command starts the services, "run" an app.`);
    }

    return container;
  }

  /**
   * Runs a command in the container of an app or service, and returns its stdout without the space around it.
   *
   * ```typescript
   * dev.exec('postgres', ['psql', '-U', 'shop', '-d', 'shop', '-v', 'ON_ERROR_STOP=1'], { input: 'TRUNCATE orders;' });
   * ```
   *
   * The values of `env` go to Docker in its environment, not on its command line.
   *
   * @param name As in `dev-containers.json`
   * @param command The program and its arguments; no shell takes part
   * @throws DevContainersError with `exitCode`, `stdout` and `stderr` when it fails. The message has the program and stderr, not the arguments.
   */
  exec(name: string, command: readonly [string, ...string[]], { env = {}, input = '', timeout }: DevContainersExecOptions = {}): string {
    return DevContainers.#run(
      'docker',
      ['exec', '--interactive', ...Object.keys(env).flatMap(key => ['--env', key]), this.container(name), ...command],
      `${command[0]} in ${name}`,
      { env: { ...process.env, ...env }, input, timeout },
    ).trim();
  }

  static #info(bootstrap: string): DevContainersInfo {
    const info: DevContainersInfo = JSON.parse(DevContainers.#run(process.execPath, [bootstrap, 'info'], `${bootstrap} info`));

    if (!info.endpoints) {
      throw new DevContainersError(`${bootstrap} names an older image: DevContainers needs dev-containers 0.5 or later`);
    }

    return info;
  }

  static #running({ apps, services }: DevContainersInfo): Map<string, string> {
    return new Map(Object.entries({ ...apps, ...services }).flatMap(([name, { container }]) => (container ? [[name, container] as const] : [])));
  }

  static #run(program: string, args: readonly string[], what: string, options: { env?: NodeJS.ProcessEnv; input?: string; timeout?: number } = {}): string {
    const { status, signal, error, stdout, stderr } = spawnSync(program, args, { ...options, encoding: 'utf8', maxBuffer: DevContainers.#MAX_OUTPUT, windowsHide: true });

    if (error || status !== 0) {
      const ending = error ? `failed: ${error.message}` : status === null ? `was ended by ${signal}` : `exited with code ${status}`;

      throw new DevContainersError([`${what} ${ending}`, stderr?.trim()].filter(Boolean).join('\n'), { exitCode: status, stdout: stdout ?? '', stderr: stderr ?? '', cause: error });
    }

    return stdout;
  }
}
