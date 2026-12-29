import { mountMfe, type MfeState } from '@telperion/mfe';
import { BehaviorSubject, distinctUntilChanged, filter, map, merge, ReplaySubject, scan, shareReplay, startWith, Subject, switchMap, type Observable } from 'rxjs';
import { Remotes, type RemoteName } from './remotes';
import type { ShellContext } from './shell-context';

/** The demo shell: which remote is selected, how its mount is doing, and a log of both sides */
export class ShellLab {
	static readonly initial: RemoteName = 'calendar';

	readonly #hosts = new ReplaySubject<HTMLElement | null>(1);
	readonly #selections = new BehaviorSubject<RemoteName>(ShellLab.initial);
	readonly #retries = new Subject<void>();
	readonly #messages = new Subject<string>();
	readonly #context: ShellContext = { user: 'Ada', log: (text) => this.#messages.next(text) };

	readonly selected$: Observable<RemoteName> = this.#selections.pipe(distinctUntilChanged());

	readonly #mounts$ = this.#hosts.pipe(
		filter((host) => host !== null),
		distinctUntilChanged(),
		switchMap((host) => this.selected$.pipe(switchMap((name) => this.#mount(host, name)))),
		// One mount for every reader, for as long as the frame lives
		shareReplay(1),
	);

	readonly state$: Observable<MfeState> = this.#mounts$.pipe(map(({ state }) => state));

	/** What the shell saw and what the remotes said, oldest first */
	readonly log$: Observable<readonly string[]> = merge(
		this.#messages,
		this.#mounts$.pipe(map(({ name, state }) => `shell: ${name} → ${state.status}`)),
	).pipe(
		scan((log, line) => [...log, line], [] as readonly string[]),
		shareReplay(1),
	);

	/** The element the remotes are mounted in, as a React `ref` */
	readonly attach = (host: HTMLElement | null): void => this.#hosts.next(host);
	readonly select = (name: RemoteName): void => this.#selections.next(name);
	readonly retry = (): void => this.#retries.next();

	/** The remote, mounted again on every retry */
	#mount(host: HTMLElement, name: RemoteName): Observable<{ name: RemoteName; state: MfeState }> {
		return this.#retries.pipe(
			startWith(undefined),
			switchMap((_, attempt) => mountMfe({ load: () => Remotes.load(name, attempt), host, basePath: `/${name}`, context: this.#context })),
			map((state) => ({ name, state })),
		);
	}
}
