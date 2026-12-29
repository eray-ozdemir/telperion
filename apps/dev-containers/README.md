# Dev Containers

Runs the dev servers of a pnpm workspace in Docker, isolated from the machine you work on. Code that gets in through a dev
server (a hole in it, an infected package) stays in that app's container and does not run as you, with your files, tokens
and browser profile in reach. The work itself stays the same: the terminal with its keyboard shortcuts, live reload,
breakpoints, worktrees side by side.

Everything is one image: the toolchain, the firewall, the source mirror and the CLI. A project commits two files, a
bootstrap file that names the image by its digest and a `dev-containers.json`. Nothing from npm runs on the host, and the
containers and the CLI always fit each other.

It needs Docker with Compose (Engine 26+, for volume subpaths), Node 22+ and git on the host. On Linux the checkout
must be readable for uid 1000, the user of the containers: as that user, or with read access for others. It is not related to the
`devcontainer.json` standard, where the editor moves into the container; here only the dev servers do.

## Commands

```bash
node .workspace/dev.mjs run <app> [script]   # one app in this terminal; Ctrl+C stops it and only it
node .workspace/dev.mjs env                  # write the .env files from their templates
node .workspace/dev.mjs infra                # start the infrastructure: databases and the like
node .workspace/dev.mjs infra stop           # stop it; "infra reset" also deletes its data
node .workspace/dev.mjs tunnel               # make the apps and services with a subdomain public; "tunnel stop" ends it
node .workspace/dev.mjs stop [app...]        # stop this checkout's apps from another terminal
node .workspace/dev.mjs recreate [app...]    # delete the containers with their source copy and caches; the next run makes them again
node .workspace/dev.mjs status [app...]      # check the containers, the tunnel and every address
node .workspace/dev.mjs logs <service>       # follow the log of a service, an app or the tunnel ("frpc")
node .workspace/dev.mjs info                 # this checkout's environment as JSON: slot, addresses, Compose projects
node .workspace/dev.mjs exec <service> <command...>   # run a command in the container of a service, or of an app
node .workspace/dev.mjs list                 # the environments of all checkouts, and who has which slot
node .workspace/dev.mjs prune [checkout...]  # show what deleted worktrees left behind; "prune --delete" deletes it
node .workspace/dev.mjs clean                # delete dependency volumes and dev-containers images that no container uses any more
```

Projects put these behind package scripts, see [Setting up a project](#setting-up-a-project).

More about [`env`](#the-env-files), [`infra`](#infrastructure), [`tunnel`](#tunnel), [`status` and `logs`](#is-everything-up),
[`info` and `exec`](#for-scripts), and [`list` and `prune`](#what-a-deleted-worktree-leaves).

## Setting up a project

### 1. Copy the bootstrap file

Copy [bootstrap/dev.mjs](bootstrap/dev.mjs) into the project (`.workspace/dev.mjs`, say; any folder below the root works) and fill
in `IMAGE` with the line from the release's summary. **Updating is changing this line.**

### 2. Write dev-containers.json

It belongs in the root of the repository. [Configuration](#configuration) has every key.

```json
{
	"$schema": "https://raw.githubusercontent.com/telperiontech/telperion/main/apps/dev-containers/schema/dev-containers.schema.json",
	"name": "shop",
	"registry": { "host": "npm.example.com", "scope": "@example" },
	"infrastructure": ".workspace/mediator/docker-compose.yml",
	"services": { "postgres": { "ports": ["4030:5432"], "egress": "none" } },
	"envTemplates": ["apps/api/.env.example"],
	"apps": {
		"web": { "ports": [4000] },
		"api": {
			"ports": [4010],
			"debugPorts": [4090],
			"envFile": "apps/api/.env",
			"check": "/health",
			"uses": ["postgres"],
			"egress": "public"
		}
	}
}
```

### 3. Add the scripts

Give each app a script that starts the dev server, `serve` unless the config says otherwise, and make `dev` start the container:

```json
"dev": "node ../../.workspace/dev.mjs run web",
"serve": "dev-container-only && ng serve --host 0.0.0.0"
```

`dev-container-only` exists only in the image, so nobody starts the dev server on the host by accident. The server
must listen on `0.0.0.0`; so must a debugger (`--inspect=0.0.0.0:4090`).

### 4. Check the workspace

- The root `package.json` has a `packageManager` (`pnpm@<x.y.z>`) and lists the packages whose install scripts may run in
  `pnpm.onlyBuiltDependencies` (or in pnpm-workspace.yaml).
- Everything the dev server writes is git-ignored or new: a file that came from the host is overwritten by the host's version
  within seconds.
- The config names what the apps use of the [infrastructure](#infrastructure), and the [tunnel](#tunnel) if there is one.

`prepare` and `postinstall` scripts of the workspace's own packages do not run in the containers. If a dev server needs
what they generate, its `serve` script has to run them (`pnpm --filter @example/theme build && ng serve ...`).

## Configuration

Editors check the file against [the schema](schema/dev-containers.schema.json), and the CLI checks it against the same
one. Paths are relative to the root of the repository. The packages come from `pnpm-workspace.yaml`.

| Key | |
| --- | --- |
| `name` | Prefix of the project's containers, volumes and networks; unique on the machine |
| `registry` | A private npm registry: `host` (with a path if it has one), `scope`, and `tokenEnv`, a variable that holds the token. Without it the token is the `//<host>/:_authToken` line of `~/.npmrc`; no other line is used. |
| `slots` | How many checkouts can run at the same time, 1 to 6, default 4. See [Environments](#environments). |
| `infrastructure` | The Compose file that `infra` starts, for every checkout on its own |
| `services.<service>.ports` | The ports of a service in that file, written as an app's. The first is its address. See [Infrastructure](#infrastructure). |
| `services.<service>.subdomain` | Its name in the tunnel |
| `services.<service>.check` | As an app's |
| `services.<service>.egress` | `none` puts it behind the firewall, see [Infrastructure](#infrastructure). Default: as the Compose file has it. |
| `tunnel` | `server`, `zone` and `identity`, see [Tunnel](#tunnel) |
| `envTemplates` | The templates that `env` writes `.env` files from, see [The .env files](#the-env-files) |
| `shared` | Files and folders every app needs besides its packages. The root's `package.json`, `pnpm-workspace.yaml`, `nx.json` and `tsconfig*.json` are always there. |
| `apps.<app>.paths` | The app's own packages and folders, with `*` for one level (`widgets/*`). The workspace packages they depend on are added, however deep; a folder that is read without being a dependency (texts, icons) has to be listed. Default: the workspace folder named like the app. |
| `apps.<app>.cwd` | The package whose script runs, `.` for the root. Default: the first of `paths`. |
| `apps.<app>.script` | Default `serve` |
| `apps.<app>.ports` | `4000`, or `"4001:4000"` (host:container). Always on `127.0.0.1`. The first is the app's address. |
| `apps.<app>.subdomain` | Its name, or a list of names, in the [tunnel](#tunnel). A name can have dots: `calendar.shop` |
| `apps.<app>.check` | The path that [`status`](#is-everything-up) requests: `"/health"`, or one for each address of several: `{ "api": "/health", "npm": "/-/ping" }` |
| `apps.<app>.uses` | The `services` it connects to; needs `egress` `public` |
| `apps.<app>.debugPorts` | The same, but refused from everywhere except this machine |
| `apps.<app>.envFile` | The app's `.env`, read as Node reads it. The container gets the values, not the file. |
| `apps.<app>.env` | Variables that differ inside Docker; they win over `envFile`. `${DEV_<NAME>_URL}` and `_HOST` are addresses, as in a [template](#the-env-files). No secrets: this file is committed. |
| `apps.<app>.egress` | `none` (default) or `public`, see [Isolation](#isolation) |
| `apps.<app>.memory` | Default `3g` |
| `apps.<app>.export` | `{ "from": ..., "to": ... }`, see [Exporting a build](#exporting-a-build) |

### Environments

Every checkout of the repository, the main one and each git worktree, has an environment of its own: its apps, its infrastructure
with its own databases, its networks and its tunnel. Several run at the same time, and an app reaches only what is in its own.

**Data and public addresses belong to the checkout, ports on this machine to a slot.** In the [tunnel](#tunnel) a worktree has its name
in its domain, and the main checkout has none there, so both keep their addresses for good:

| | Domain | `"subdomain": "api"` |
| --- | --- | --- |
| Main checkout | `pc.alice.dev.shop.example.com` | `api.pc.alice.dev.shop.example.com` |
| Worktree `task-a` | `task-a.pc.alice.dev.shop.example.com` | `api.task-a.pc.alice.dev.shop.example.com` |

Ports are few and are used again. A running checkout has one of the `slots`:

| | Slot 1 | Slot 2 | Slot n |
| --- | --- | --- | --- |
| Host port, for `"4010:3000"` | 4010 | 14010 | + (n - 1) × 10000 |
| Port in the container | 3000 | 3000 | the same |

**Without a tunnel**, and for what has no `subdomain`, the address is such a port on `localhost`, and changes with the slot.

- **A checkout gets a slot** with `run`, `infra`, `tunnel` or `env`, and keeps it while anything of it runs. After that the slot is
  free. `infra` keeps running until `infra stop`, so it keeps the slot too.
- **Which one:** the one it holds, else its last one if that is free, else the first free one. Worktrees come to slot 1 last, so the
  main checkout usually has it; it is not reserved.
- **When all are taken**, the command fails and names the checkouts that have them. Nobody's environment is stopped for another's.
- **`env` while nothing runs** picks a slot in the same way and writes its ports, but does not hold it. If another checkout
  takes it before the next start, that start gets another slot and corrects the `.env` files.
- **The `.env` files follow.** `run`, `infra` and `tunnel` first bring the `.env` files up to date: a line changes only if it is exactly
  what `env` writes for another slot. Secrets, filled-in values and lines somebody changed stay; a changed address is reported.
- **Ports of all slots must be free** and valid: `slots` × 10000 above the highest one at most 65535, and no port of a slot may be
  another one of the project.
- **Not every worktree can have a domain.** With a tunnel its name must be a DNS label (`a-z`, `0-9` and `-`, at most 63 characters),
  and not the last part of a `subdomain`: a worktree `api` would be at the main checkout's `api`. Such a worktree is refused
  before it starts anything.

Who has which slot is not written down anywhere: it is what Docker runs, by the containers' labels. The CLI chooses under a lock
(the container `<name>-slot-lock`, which ends with the CLI) and holds the slot with a small container until the first real one runs,
so two checkouts can start at the same moment. `<name>-<checkout>-slot` is a container that never starts and remembers the last slot.

An address that is *stored*, in a database for example (the redirect URI of an OIDC client), does not follow. Set it from the `.env`
when the service starts: then it is right for a new worktree, and in another slot for what is on `localhost`. What somebody
else's console has registered (a webhook, a redirect URI at a sign-in provider) belongs to one address: usually the main checkout's,
and each worktree that needs it registers its own.

#### For scripts

Container names, ports and Compose projects differ from checkout to checkout. `info` prints them as JSON, and nothing else on stdout:

```json
{
  "name": "shop",
  "checkout": "task-a",
  "path": "/home/alice/shop/worktrees/task-a",
  "slot": 2,
  "running": true,
  "base": "task-a.pc.alice.dev.shop.example.com",
  "composeProjects": { "apps": "shop-task-a", "infrastructure": "shop-task-a-infra" },
  "addresses": { "DEV_API_URL": "https://api.task-a.pc.alice.dev.shop.example.com", "DEV_API_HOST": "api.task-a.pc.alice.dev.shop.example.com", "DEV_POSTGRES_URL": "http://localhost:14030", "DEV_POSTGRES_HOST": "localhost:14030" },
  "endpoints": {
    "api": { "target": "api", "url": "https://api.task-a.pc.alice.dev.shop.example.com", "check": "/health", "proxy": "shop-api-task-a.pc" },
    "postgres": { "target": "postgres", "url": "http://localhost:14030", "check": null, "proxy": null }
  },
  "apps": {
    "api": { "url": "https://api.task-a.pc.alice.dev.shop.example.com", "host": "api.task-a.pc.alice.dev.shop.example.com", "ports": [{ "host": 14010, "container": 3000 }], "debugPorts": [], "running": false, "container": null }
  },
  "services": {
    "postgres": { "url": "http://localhost:14030", "host": "localhost:14030", "ports": [{ "host": 14030, "container": 5432 }], "running": true, "container": "shop-task-a-infra-postgres-1" }
  }
}
```

`endpoints` has every address by its name, those of further subdomains too: the app or service that answers there (`target`), the path
that `status` requests, and the name of its proxy in the tunnel. `base` is `null` without a tunnel, `url` and `host` without a port. `running` says that the checkout holds the slot; otherwise it is
its last one, still free. `info` takes no slot: a checkout that never had one, or whose last one is another's now, gets an error
instead of addresses that lead elsewhere. It has no value of a `.env` file and no token.

`exec` replaces `docker exec <container name>`, with its input, output and exit code:

```bash
node .workspace/dev.mjs exec postgres psql -U admin -d shop < seed.sql
```

Each of these calls starts the CLI, which takes about a second. Tests and scripts in Node ask once and go to Docker after that with
[`@telperion/node-utils/dev-containers`](../../libs/node-utils/README.md#dev-containers):

```ts
const dev = DevContainers.read('.workspace/dev.mjs');
await page.goto(dev.url('web'));
dev.exec('postgres', ['psql', '-U', 'admin', '-d', 'shop', '-tAc', 'SELECT count(*) FROM orders']);
```

#### Is everything up

`status` prints the addresses of the checkout, and checks what is behind them. It exits with 1 when a line says `[FAIL]`:

```
Infrastructure
  [ok]   postgres     Up 2 hours (healthy)
  [ok]   postgres-net Up 2 hours (healthy)

Tunnel, since its last login attempt
  [ok]   logged in to gate.example.com:7000
  [ok]   shop-api-pc is public

Requests
  [ok]   api https://api.pc.alice.dev.shop.example.com/health -> 200
```

- **Apps:** one that does not run is a warning, as nobody has to run them all. `status api web` says that these two must run.
- **Infrastructure:** every container of it must run and not be unhealthy. One that ended with exit code 0 did its job, unless it is in
  `services`; one of those that does not exist is an error too.
- **Tunnel:** from the log of frpc since its last login attempt: whether it logged in, and whether each name is public. With a
  `dev.env` the addresses are public ones, so a tunnel that does not run is an error.
- **Requests:** one for each address of what runs. A `check` must answer with less than 400. Without one, what has a `subdomain` is asked for
  `/`, where any answer below 500 will do, and the rest is not asked. The first request for a public name can take a few seconds, for its
  certificate.

What only one project knows, such as the state of its payment provider's sandbox, stays in a script of that project, next to this one:
`"dev/status": "node .workspace/dev.mjs status && node .workspace/scripts/payment-status.mjs"`.

`logs <service>` follows the log of a service, an app or the tunnel (`frpc`), and goes on when it starts again, also as another container.
Options after the name go to `docker compose logs`: `logs api --tail 100`, or `--follow=false` to see what there is and return.

#### What a deleted worktree leaves

`git worktree remove` does not know of containers and volumes. `list` shows every environment, and `prune` the containers, networks
and volumes of those whose folder is gone. It deletes them only as `prune --delete`, databases included, and nothing ever runs it by
itself. An environment whose folder Docker does not tell is deleted only by name, one that still has its folder never: there,
`infra reset` and `recreate` do that.

An environment is named after the worktree as git knows it (`.git/worktrees/<name>`), so it stays the same when the folder moves. A
new worktree with the name of a deleted one gets what that one left: prune first.

### Several packages in one container

An app can be a group: list its folders, and let the script start the watchers.

```json
"extension": { "paths": ["apps/extension", "apps/new-tab", "widgets/*"], "export": { "from": "dist/extension" } }
```

```json
"serve": "dev-container-only && pnpm --filter \"@example/extension...\" build && pnpm --parallel --filter @example/extension --filter @example/new-tab --filter \"./widgets/*\" dev"
```

They share one network, so they reach each other on `localhost`.

### Libraries that are used as built `dist`

`dist` is git-ignored, so the host's never reaches the container; it is built there and stays there. Build it first and
watch it next to the app: `pnpm --filter @example/core build && pnpm --parallel --filter @example/core --filter @example/api dev`,
with `libs/core` in the app's `paths`.

### Services that a watcher restarts

Start a service that is rebuilt and restarted with `run-service` instead of `node`. A service that is paused at a
breakpoint, or has an open SSE stream, does not end on the watcher's SIGTERM: the watcher waits forever, or the old process
stays and keeps the port (`EADDRINUSE`). `run-service <node arguments>` runs `node` with those arguments, ends it with SIGKILL
on SIGTERM and exits only after it, so the next one finds its ports free.

A Vite plugin that restarts the build spawns it in place of `process.execPath`; `child.kill()` and waiting for `exit` then
work as they are. Send SIGTERM, the default, not SIGKILL: only then does `run-service` wait for the service.

```ts
child = spawn('run-service', ['--enable-source-maps', '--inspect=0.0.0.0:4090', 'dist/main.js'], { stdio: 'inherit' });
```

Nest gets it as the program to run, and adds the arguments itself. The inner `exec` belongs there: without it nest waits for
the shell around the service, not for the service.

```json
"serve": "dev-container-only && nest start --watch --debug=0.0.0.0:4090 --exec \"exec run-service\""
```

- On Ctrl+C the service has two seconds to shut down in order. On a restart it has none: shutdown hooks do not run.
- It ends the service, not processes that the service started itself.
- Like `dev-container-only`, it exists only in the image.

### Exporting a build

`export` copies a folder from the container to the host whenever it changed and then stayed the same for a second, and once
more when the script finishes; for a browser extension that Chrome loads from the host, for example. The build may be
incomplete if a script pauses longer than that in the middle of it.

The container still cannot write to the host. A container of its own, with nothing but the app's volume (read-only) and no
network, sends the files to the CLI, and the CLI writes them. It treats them as hostile and refuses the whole build if it
has a link or a special file, an absolute path or one with `..`, characters or device names that Windows gives a meaning,
hidden files or `node_modules`, two names that differ only in case, more than 20,000 files or more than 256 MB. The target must
be git-ignored and must not be, or contain, a link. **What is in the target but not in the build is deleted.**

An exported file is still a file that code in the container made. Load it into a browser profile, do not run it.

### Infrastructure

`infra` starts the project's own Compose file: databases, a local identity provider and the like. What the apps use of it is
declared once, in `dev-containers.json`:

```json
"infrastructure": ".workspace/mediator/docker-compose.yml",
"services": {
	"idp": { "ports": ["4013:8080"], "subdomain": "idp" },
	"postgres": { "ports": ["4030:5432"] }
},
"apps": {
	"api": { "ports": [4010], "subdomain": "api", "egress": "public", "uses": ["idp", "postgres"] }
}
```

The Compose file then has the services without `ports` and without the apps' networks; the CLI adds both when it starts them. Every
checkout starts the file for itself, so it cannot have what is the same for all: `container_name`, published `ports`, `network_mode:
host`, and volumes or networks that are `external` or have a `name`. `infra` refuses these and says what to change.

- **An address is the same everywhere.** `localhost:4013` is the identity provider in the browser, for tools on the host and
  inside the containers of the apps that use it; in slot 2 it is `localhost:14013` in all three. An OIDC issuer has to be one address for the browser and the server, and one
  `.env` fits the container and a build that runs on the host.
- **An app reaches only what it `uses`.** Every app has a network of its own, `<name>-<checkout>-app-<app>`, and a service joins those of
  its users, so the apps do not reach each other. There a service also has its own name (`postgres:5432`).
- **A service is named as in the Compose file.** One with `network_mode: service:<other>` is found through that other one.

A database that an app signs in to as a superuser can run commands in its own container. `"egress": "none"` puts a service behind the
firewall of the apps: it answers, and opens no connection.

```json
"postgres": { "ports": ["4030:5432"], "egress": "none" }
```

`infra` then adds a container `<service>-net` that has the service's network, names and ports, and starts the service after it. In the
Compose file the service is a plain one, without `network_mode`, and without what Docker does not allow for a container in another
one's network (`hostname`, `dns`, `extra_hosts`, `links`, `expose`). A firewall that the file had for it, a `postgres-net` with
`confine-network`, has to go: `infra` says so. The database's volume stays as it is. For other firewalls of its own the file can use this
image, which `infra` passes in as `DEV_CONTAINERS_IMAGE`.

The file can also use the addresses, by the names they have in a [template](#the-env-files): `ISSUER_URL: ${DEV_IDP_URL:-}`.

Other commands on the same file (`docker compose ... config`) do not know these variables; that is what the default after `:-` is
for.

### Tunnel

Apps and services with a `subdomain` can be public, to test on a phone or to receive webhooks, through an
[frp](https://github.com/fatedier/frp) server with [frp-gate](../frp-gate):

```json
"tunnel": { "server": "gate.example.com:7000", "zone": "dev.shop.example.com" }
```

Each developer has a git-ignored `.workspace/dev.env` (`tunnel.identity` names another file):

```bash
FRP_GATE_USER=alice
DEV_DEVICE=pc
FRP_GATE_TOKEN=...
```

`tunnel` then makes them public at `https://<subdomain>.pc.alice.dev.shop.example.com`, those of a [worktree](#environments) at
`https://<subdomain>.<worktree>.pc.alice.dev.shop.example.com`, and prints the addresses. The subdomain
`""` is the domain itself. A list gives one app several: `["api", "npm"]`. Without a `dev.env` everything is on localhost. **A
name in the tunnel is open to the whole internet**: give no database a `subdomain`. Debug ports are never tunnelled.

**Certificates.** The CLI tells frp-gate the checkout's domain. From frp-gate 1.3 on, if [set up for
it](../frp-gate/README.md#one-certificate-per-domain), there is one certificate for the domain and all names in it, ordered when the
tunnel starts. Otherwise the gateway gets one per name with its first request, and Let's Encrypt gives a registered domain
50 new ones a week: with several names per checkout, a few new worktrees use that up.

A server behind the tunnel gets the public host name and `X-Forwarded-Proto: https`, but not the visitor's IP address.

### The .env files

`env` writes a `.env` next to every committed template in `envTemplates` (`.env.example` or `.env.template`):

```bash
# apps/api/.env.example
API_URL=${DEV_API_URL}
OIDC_ISSUER_URL=${DEV_IDP_URL}
DATABASE_URL=postgres://shop:shop@${DEV_POSTGRES_HOST}/shop
OIDC_CLIENT_SECRET=<shared oidc-client-secret>
SESSION_SECRET=<generated>
MAIL_FROM=<optional: a sender address>
PAYMENT_API_KEY=<the key of your sandbox account>
```

| In the template | In the `.env` |
| --- | --- |
| `${DEV_<NAME>_URL}` | The address of an app or service, or of a further subdomain: `https://…` in the tunnel when there is a `dev.env` and it has a subdomain, else `http://localhost:<port>`. `ADMIN_API` stands for `admin-api`, and for a further subdomain `admin.api`. |
| `${DEV_<NAME>_HOST}` | The same without `http(s)://` |
| `<generated>` | A random secret, made once and then kept. A value under 32 characters is replaced. |
| `<shared NAME>` | The same, with one value for all templates that name it, whatever the key |
| `<optional: …>` | What the developer filled in, or empty |
| any other `<…>` | The same, and `env` lists it while it is empty |
| anything else | As it is |

A key that only the `.env` has is kept, at the end. What a developer filled in (`<optional: …>` and any other `<…>`) comes from the
main checkout's `.env` while the worktree's does not have the key. Generated and shared secrets do not: a worktree has databases of
its own, so it has secrets of its own. Neither do the keys that are not in the template, which can hold another environment's address.
Values are never printed. After `env`, start the apps and `infra` again: they read the files at their start.

## How it works

The apps of a checkout are one Compose project: `<name>-main` for the main checkout, `<name>-<worktree>` for a worktree. Its
infrastructure is another: `<name>` for the main checkout, `<name>-<worktree>-infra` for a worktree. An app has three containers, kept
between runs; only `<app>-net` and the networks go when nothing of the checkout runs, as Docker has a limited number of networks:

| Container | |
| --- | --- |
| `<app>-net` | The app's network: published ports and firewall ([confine-network](image/bin/confine-network)). The only one with a privilege (`NET_ADMIN`), and it runs none of the project's code. |
| `<app>-source` | Mirrors the app's part of the checkout from a **read-only** mount into a volume ([mirror-source](image/bin/mirror-source)). It has no network. |
| `<app>-app` | The dev server or the watchers. It waits for the firewall, however it is started. |

**Source** goes one way. File events do not cross a mount from Windows, so the CLI watches the files on the host and names the
changed ones to `source`, which copies them at once; a full pass every 3 seconds covers the rest (deletions, branch switches,
edits made while nothing ran). Git decides what crosses: git-ignored files never do, nor `.env*`, `.npmrc`, `.git` and
`node_modules`, whatever `.gitignore` says. A file that is ignored but committed does not cross either.

**Dependencies** are installed once per lockfile into the volume `<name>-dependencies-<hash>`, which all apps and all
checkouts with that lockfile mount read-only. Two containers do it, both behind the firewall and neither with the checkout
mounted. The first has the registry token, over stdin, and runs no install script. The second runs the scripts of the packages
in `onlyBuiltDependencies` and no others, and has no token. The image has no compiler: a package that has to compile (no
prebuilt binary for Linux) does not work. Both of pnpm's linkers (`isolated`, `hoisted`) work.

**Node** is the image's: one version for all projects, patched in one place. If a project's `engines.node`, `.nvmrc` or
`.node-version` does not allow it, the install stops and says so. **pnpm** is the project's: the exact version of
`packageManager` is installed next to the dependencies, and checked against the hash if the field has one. pnpm versions
differ in how they read the config and lay out `node_modules`, so it has to be the one that wrote the lockfile, while a set of
versions baked into the image would need a new image for every project's update.

**Tool caches** in `node_modules` (`.cache`, `.vite`, `.vite-temp`, `.astro`, `.tmp`) are kept in the app's volume.

**Worktrees** run side by side, each in its own [environment](#environments).

**The CLI** is copied out of the image into `~/.cache/dev-containers/<image id>` on first use.

## From 0.4 or 0.5 to 1.0

Public addresses no longer belong to a slot. Every checkout gets its new one **once**, with its next `run`, `infra`, `tunnel` or `env`:

| | Before | Now |
| --- | --- | --- |
| Main checkout | `pc`, or `pc-2`, ... in another slot | always `pc.alice.dev.shop.example.com` |
| Worktree `task-a` | `pc`, `pc-2`, ... | `task-a.pc.alice.dev.shop.example.com` |

Without a tunnel nothing changes.

1. **`.env` files** change by themselves, as with a new slot. A line that somebody changed is reported and stays.
2. **`tunnel`** once in every checkout that uses it: a tunnel that runs keeps the old names until then. Do it in the checkout that had slot
   1 first: if that is a worktree, it has the main checkout's names until then, and the main checkout's tunnel gets "already exists".
3. **Data that holds an address** has the old one: redirect URIs, issuers, links to uploads. Change it with the project's own script, or start
   again with `infra reset`, **which deletes the checkout's data**. If its services set their addresses from the `.env` at start,
   nothing is to be done.
4. **Consoles of others** (webhooks, sign-in providers) need the new address of a worktree that uses them. The main checkout's stays,
   if it had slot 1.
5. **Worktrees with a name that has no domain** ([above](#environments)) are refused. Before the update, save what is only there; then
   `git worktree remove` and add it under another name. Its environment goes with `prune`.
6. **Scripts and tests** that build a name from `pc-<n>`: use `info`, whose `base`, `url` and `proxy` are right in both versions.

Checkouts with 0.4 run next to those with 1.0: slots work as before. Only one can have the domain `pc`: the main checkout with 1.0,
or whichever with 0.4 has slot 1. If both start a tunnel, the second is refused for "already exists"; `status` shows it.

frp-gate needs no update. An older one ignores the domain that the CLI sends, and certificates are made on demand as before.

## From 0.3 to 0.4

In 0.3 all checkouts shared one infrastructure and one set of addresses.

1. **The Compose file:** remove `container_name`, published `ports` (they go to `services` in `dev-containers.json`), and `external` and
   `name` of volumes and networks. `infra` lists what is left to do.
2. **Ports:** those of all slots must be valid and free, or set `slots`. With `"slots": 1` only one checkout runs at a time.
3. **Scripts:** use `info` and `exec` instead of container names, ports and `docker compose --project-name <name>`.
4. **Whatever has addresses registered** needs the checkout's (see [From 0.4 or 0.5 to 1.0](#from-04-or-05-to-10)).
5. **Run `infra` once in the main checkout**, also if it runs: the services join the new networks and get the labels of the slot.
6. **In every worktree** run `env` and `infra`, and create its database as for a new developer.

**The data:** nothing is moved or deleted. The main checkout's infrastructure keeps the Compose project `<name>`, so it goes on with the
volumes that all checkouts shared. A worktree starts with empty ones.

A volume that had a `name` of its own or was `external` stays where it is, but the main checkout uses `<name>_<key>` from now on. To
take the data along, stop what uses the old one and copy it:

```bash
docker volume create --label com.docker.compose.project=shop --label com.docker.compose.volume=postgres_data shop_postgres_data
docker run --rm -v old_name:/from:ro -v shop_postgres_data:/to alpine cp -a /from/. /to
```

**Checkouts that still have 0.3** can run next to those with 0.4. They know no slots: they always have the addresses of slot 1 and share the
Compose project `<name>`, which is the main checkout's infrastructure. A checkout with 0.4 sees them and takes another slot.

- **0.4 has slot 1, and 0.3 starts the same app:** 0.3 refuses, and names the checkout that runs it.
- **0.4 has slot 1, and 0.3 starts another app:** 0.3 does not notice, and both are behind one set of addresses. The next `run`, `infra`,
  `tunnel` or `env` of the checkout with 0.4 stops with the name of the other. Stop one of the two.
- **0.4 has slot 1, and 0.3 starts `infra`:** Docker reports a port that is taken, unless that infrastructure is the main checkout's (below).

What the commands of 0.3 do to what 0.4 runs:

| 0.3 command | A worktree with 0.4 | The main checkout with 0.4 |
| --- | --- | --- |
| `run` | safe | safe |
| `stop`, `recreate` | safe: only their own checkout's apps, never a database | safe |
| `clean` | safe: only what no container uses. An image or dependency volume that is unused right now is fetched again. | the same |
| `infra` | safe, or a taken port in slot 1 | **takes its services over**: the data stays, but they are at slot 1 and on the networks of 0.3, so its apps do not reach them. `infra` in the main checkout takes them back. |
| `infra stop` | safe | **stops its services** |
| `infra reset` | safe | **deletes its data** |
| `tunnel`, `tunnel stop` | safe | **replaces or stops its tunnel** |

So while branches with 0.3 need the infrastructure, leave the main checkout's to them, and work with 0.4 in worktrees. Once the main
checkout runs its own with 0.4, do not use `infra` and `tunnel` of 0.3 any more, and merge the update into the branches you still work
on. `clean` of 0.4 deletes the old networks when nothing uses them.

## Isolation

An app container runs as a normal user without capabilities, on a read-only root file system. It has no mount of the host, no
Docker socket, no token, no other app's source or variables, and cannot change `node_modules`.

| | `egress: none` | `egress: public` |
| --- | --- | --- |
| Internet, DNS | no | yes |
| Home network, this machine, containers of other projects and checkouts | no | no |
| The services it `uses`, and other containers on its own network | no, but they reach the app | yes |

**Not blocked:**

- An app with `egress: public` can send what it holds to the internet: its variables, its source copy, what it reads from its
  database. An app with `egress: none` can still hand it to whoever requests a page, also through a tunnel.
- `public` means every public address, including your own servers and your home's public IP address.
- An allowed install script runs with internet access and can change the installed packages of all apps with that lockfile.
- The containers share the host's (or Docker Desktop's) kernel. This is a container, not a virtual machine.
- A page from a dev server runs in your browser, on your dev domain. An exported build runs where you load it.
- The infrastructure is the project's own Compose file: it is as isolated as that file makes it.
- What runs on the host stays on the host: the editor, tests, builds and lint, with the host's `node_modules`.
- The CLI runs on the host with your rights, and so does the bootstrap file. Both come from the repository you check out and
  the digest it names.

**On suspicion:** `recreate` deletes the apps' containers, source copies and caches. To drop the dependencies too, run it in
every checkout, then `clean` and `docker volume rm <name>-pnpm-store`.

## Development

```bash
nx test dev-containers       # or ./test.sh: lint, unit tests, integration test against Docker
docker build -t dev-containers:local apps/dev-containers
DEV_CONTAINERS_IMAGE=dev-containers:local node .workspace/dev.mjs run web   # in a project: use the local image
```

The ports and networks of a service come from `uses` ([forward-ports](image/bin/forward-ports),
[infrastructure.mjs](cli/infrastructure.mjs)); a service's firewall from `egress` ([confined-services.mjs](cli/confined-services.mjs)).

The integration tests make projects named `dc-fixture-*` (one plays 0.3 with its labels and lookups), use the ports 10590-10595 and, for the second slot, 20590-20595, and delete
what they made.

A tag `dev-containers-v<x.y.z>` publishes `ghcr.io/telperiontech/dev-containers`; the summary of that run has the `IMAGE` line
for the bootstrap file.

## License

Apache-2.0
