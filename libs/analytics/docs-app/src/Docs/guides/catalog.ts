/** The guides, in sidebar order. React-free: the sitemap reads it */
export const GUIDE_CATALOG = [
	{ id: 'consent', title: 'Consent and purposes', summary: 'Hand analytics the purposes that are granted now, and see what a provider receives when they change, with a live demo.' },
	{ id: 'page-views', title: 'Page views without ids', summary: 'Route patterns instead of addresses, and the origin instead of the referrer.' },
	{ id: 'events', title: 'Typed events', summary: 'Declare custom events once; their names and parameters are checked at compile time.' },
	{ id: 'ga4', title: 'Google Analytics 4', summary: 'gtag.js after consent, with Consent Mode v2 and private defaults.' },
	{ id: 'csp', title: 'Content-Security-Policy', summary: 'The sources each provider needs, read from the providers themselves.' },
	{ id: 'providers', title: 'Writing a provider', summary: 'Connect another analytics service as a plain object, with the same consent gate.' },
	{ id: 'testing', title: 'Testing', summary: 'The recording provider and the in-memory page: assert what an app sends, and when.' },
	{ id: 'angular', title: 'Angular', summary: 'The same flow over signals and the router, with @telperion/ng-pack/analytics.' },
] as const;

export type GuideId = (typeof GUIDE_CATALOG)[number]['id'];
