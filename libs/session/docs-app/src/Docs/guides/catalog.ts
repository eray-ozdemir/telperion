/** The guides, in sidebar order. React-free: the sitemap reads it */
export const GUIDE_CATALOG = [
	{ id: 'creating', title: 'Creating a session', summary: 'Where the session comes from, its three states, whose it is, and several sessions side by side.' },
	{ id: 'code-sign-in', title: 'Signing in with a code', summary: 'PendingSignIns: a sign-in that ends with a code in the address, bound to the browser that began it.' },
	{ id: 'renewal', title: 'Renewal', summary: 'One renewal at a time, also across tabs, and the work that waits for it, with a live demo.' },
	{ id: 'sign-out', title: 'Sign-out and other ends', summary: 'Ending a session, hearing of it in every tab, and telling a sign-out from a refusal.' },
	{ id: 'facets', title: 'Extra facts', summary: 'Facets: a recent sign-in, a plan or acting for a customer, which come and go while the session stays.' },
	{ id: 'fetch', title: 'With fetch', summary: 'sessionFetch adds the token, renews and sends again; and the same in Angular and React.' },
] as const;

export type GuideId = (typeof GUIDE_CATALOG)[number]['id'];
