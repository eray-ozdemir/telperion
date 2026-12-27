/** A port on this machine's `127.0.0.1` and the one in the container it leads to */
export interface DevContainersPort {
  readonly host: number;
  readonly container: number;
}

/** An app or a service of the infrastructure, as `info` of dev-containers describes it */
export interface DevContainersItem {
  /** Its address for a browser; `null` without a port */
  readonly url: string | null;
  /** The address without `http(s)://`; `null` without a port */
  readonly host: string | null;
  readonly ports: readonly DevContainersPort[];
  /** Whether its container runs */
  readonly running: boolean;
  /** The name of the running container, for `docker` commands; `null` when it does not run */
  readonly container: string | null;
}

/** An app of `dev-containers.json` */
export interface DevContainersApp extends DevContainersItem {
  readonly debugPorts: readonly DevContainersPort[];
}

/** An address: that of an app or service, or a further subdomain of one */
export interface DevContainersEndpoint {
  /** The app or service that answers there */
  readonly target: string;
  /** The address for a browser, e.g. `https://api.pc.alice.dev.shop.example.com` or `http://localhost:4010` */
  readonly url: string;
  /** The path that `status` requests, `null` when it requests none */
  readonly check: string | null;
  /** The name of its proxy in the tunnel, `null` on localhost */
  readonly proxy: string | null;
}

/** What `info` of dev-containers 0.5 or later prints: the environment of one checkout */
export interface DevContainersInfo {
  /** The project's name in `dev-containers.json` */
  readonly name: string;
  /** `main`, or the name of the git worktree */
  readonly checkout: string;
  /** The checkout's folder */
  readonly path: string;
  /** Which set of addresses the checkout has */
  readonly slot: number;
  /** Whether anything of the checkout runs, so that it holds its slot */
  readonly running: boolean;
  /** The domain of the checkout in the tunnel, `null` on localhost */
  readonly base: string | null;
  readonly composeProjects: { readonly apps: string; readonly infrastructure: string };
  /** The `DEV_<NAME>_URL` and `DEV_<NAME>_HOST` of the templates */
  readonly addresses: Readonly<Record<string, string>>;
  readonly endpoints: Readonly<Record<string, DevContainersEndpoint>>;
  readonly apps: Readonly<Record<string, DevContainersApp>>;
  readonly services: Readonly<Record<string, DevContainersItem>>;
}
