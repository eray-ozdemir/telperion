/** The guides, in sidebar order. React-free: the sitemap reads it */
export const GUIDE_CATALOG = [
	{ id: 'remote', title: 'Writing a remote', summary: 'One function that starts an app in an element and returns what stops it, in any framework.' },
	{ id: 'shell', title: 'Mounting from a shell', summary: 'mountMfe as a stream: subscribe to mount, unsubscribe to take down, switchMap to change remotes, with a live demo.' },
	{ id: 'loaders', title: 'Loaders', summary: 'Native Federation, Module Federation or a plain import(): the shell passes the function that loads the module.' },
	{ id: 'states', title: 'Loading and errors', summary: 'Render loading, ready and error, retry a remote, and report what failed.' },
	{ id: 'angular', title: 'Angular', summary: 'Angular apps as remotes, and an outlet for remotes of any framework, with @telperion/ng-pack/mfe.' },
] as const;

export type GuideId = (typeof GUIDE_CATALOG)[number]['id'];
