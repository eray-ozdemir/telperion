/** The guides, in sidebar order. React-free: the sitemap reads it */
export const GUIDE_CATALOG = [
	{ id: 'overlapping-starts', title: 'Overlapping starts', summary: 'Ignore, replace, queue, run in parallel, share or run once more: the six strategies side by side, with a live demo.' },
	{ id: 'following-state', title: 'Following the state', summary: 'Pending, inputs, value and error for everybody, the answer of one call, and what happens after a success.' },
	{ id: 'browser-and-server', title: 'In a browser and on a server', summary: 'Owners that come and go, shared reports, periodic jobs, clean shutdowns, and the Angular and React layers.' },
] as const;

export type GuideId = (typeof GUIDE_CATALOG)[number]['id'];
