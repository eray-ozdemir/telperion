import { FeatureGrid, type Feature } from '@osw/docs';

const FEATURES: Feature[] = [
	{
		icon: 'palette',
		title: 'Colours that stay apart',
		text: 'Eight series colours, checked for colour blindness and for contrast in light and dark. Change any of them in CSS.',
	},
	{
		icon: 'keyboard',
		title: 'Keyboard and screen readers',
		text: 'Arrow keys move through the categories, and each one reads out all its values.',
	},
	{
		icon: 'payments',
		title: 'Money and units',
		text: 'Pass amounts in cents and a currency code. The axis, the tooltip and the labels are formatted for the reader’s language.',
	},
	{
		icon: 'speed',
		title: 'SVG or canvas',
		text: 'SVG by default. One attribute moves the painting to a worker, with the same picture and the same labels.',
	},
];

export function Features() {
	return <FeatureGrid title="What you get" features={FEATURES} />;
}
