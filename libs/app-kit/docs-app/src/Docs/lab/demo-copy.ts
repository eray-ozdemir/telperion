import type { DemoName } from '../../demos';

/** What the docs page shows above a demo's frame: its title, and the gist of the code the frame runs */
export interface DemoCopy {
	title: string;
	code: string;
	/** Height of the frame until it reports its content's */
	height: number;
}

export const DEMO_COPY: Record<DemoName, DemoCopy> = {
	strategies: {
		title: 'Press during a run',
		height: 504,
		code: `const calls = strategies.map(strategy =>
  action((id: number) => timer(1500).pipe(map(() => id)), { strategy }),
);

// One press calls all six
button.addEventListener('click', () => calls.forEach(({ call }) => call(nextId()).then(show, showDropped)));`,
	},
	renewal: {
		title: 'Four refused requests, one renewal',
		height: 345,
		code: `const session = createSession({
  source: storedSession<Grant>(new ReactiveWebLocalStorage('session-lab'), 'session'),
  identity: grant => grant.user,
  renew: grant => auth.renew(grant.refreshToken), // new data, null (refused) or an error (no answer)
});
const api = sessionFetch(session, { token: grant => grant.accessToken });

// Four requests at once: with an expired token, all of them get a 401
await Promise.all(['profile', 'orders', 'messages', 'invoices'].map(path => api(\`/\${path}\`)));`,
	},
};
