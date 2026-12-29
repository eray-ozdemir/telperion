/** The guides, in sidebar order. React-free: the sitemap reads it */
export const GUIDE_CATALOG = [
	{ id: 'playground', title: 'Playground', summary: 'Change the base colours and see every shade, the text colour on it and its contrast, in light and in dark.' },
	{ id: 'sass', title: 'Sass mixins', summary: 'Write a palette, its shades and semantic colours as CSS custom properties from a map of base colours.' },
	{ id: 'static-and-runtime', title: 'Static and runtime shades', summary: 'Plain colours mixed by Sass, or color-mix() in the browser that follows an overridden base colour.' },
	{ id: 'light-and-dark', title: 'Light and dark', summary: 'Semantic colour pairs with schemes(), or a dark theme that swaps black and white so every shade flips.' },
	{ id: 'tailwind', title: 'Tailwind v4', summary: 'The palette as a Tailwind theme, a text colour that fits any background with text-auto, and prose.' },
	{ id: 'elements', title: 'Theming elements', summary: 'The --tp-color-* names that @telperion/elements reads, so its buttons and selects follow your palette.' },
	{ id: 'contrast-tests', title: 'Contrast tests', summary: 'Check in a unit test, without a browser, that text stays readable in light and in dark.' },
	{ id: 'sass-api', title: 'Sass API', summary: 'Every mixin, function and variable of the stylesheet, generated from its source.' },
] as const;

export type GuideId = (typeof GUIDE_CATALOG)[number]['id'];
