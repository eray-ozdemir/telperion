/** The guides, in sidebar order. React-free: the sitemap reads it */
export const GUIDE_CATALOG = [
	{ id: 'signal-elements', title: 'Signal elements', summary: 'SignalLitElement and withSignals: elements that update when a signal changes, and run signal effects while they are connected.' },
	{ id: 'signal-property', title: 'Signal properties', summary: 'signalProperty: a Lit property whose value is a signal, with one place to normalize what is written.' },
	{ id: 'observing', title: 'Following Observables', summary: 'ObserveController: the latest value of an Observable or async iterable as a signal, while the element is connected.' },
	{ id: 'published-elements', title: 'Published elements', summary: 'Extend an element that comes from a library, and publish elements that others can extend.' },
] as const;

export type GuideId = (typeof GUIDE_CATALOG)[number]['id'];
