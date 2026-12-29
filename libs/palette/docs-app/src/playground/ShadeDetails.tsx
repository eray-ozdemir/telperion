import { Panel } from '@osw/docs';
import { WCAG_CONTRAST } from '@telperion/js-utils/color/wcag-contrast';
import type { ColorScheme } from '@telperion/palette/palette-config';
import { ThemePalette } from '@telperion/palette/theme-palette';

interface ShadeDetailsProps {
	token: string;
	palette: ThemePalette;
	scheme: ColorScheme;
}

const LEVELS = [
	{ label: 'AAA', minimum: WCAG_CONTRAST.AAA },
	{ label: 'AA', minimum: WCAG_CONTRAST.AA },
	{ label: 'below AA', minimum: 0 },
];
/** The ratio cut, not rounded, to two digits, so 4.499 does not read as a pass */
const describe = (ratio: number) => `${(Math.floor(ratio * 100) / 100).toFixed(2)}, ${LEVELS.find(({ minimum }) => ratio >= minimum)?.label}`;

/** The selected shade as a background and as a text colour */
export function ShadeDetails({ token, palette, scheme }: ShadeDetailsProps) {
	const color = palette.color(token, scheme);
	const text = palette.readable(color);
	const page = palette.color('white', scheme);
	const samples = [
		{ id: 'background', title: 'As a background', style: { background: color, color: text }, classes: `bg-${token} text-auto`, ratio: palette.contrast(ThemePalette.AUTO, token, scheme) },
		{ id: 'text', title: 'As text on the page', style: { background: page, color }, classes: `bg-white text-${token}`, ratio: palette.contrast(token, 'white', scheme) },
	];

	return (
		<Panel id="palette-shade" icon="colorize" title={<span className="font-mono">{token} · {color}</span>}>
			<div className="grid gap-4 p-4 sm:grid-cols-2">
				{samples.map((sample) => (
					<div key={sample.id}>
						<p className="text-xs font-semibold text-neutral-900">{sample.title}</p>
						<p className="mt-2 rounded-lg border border-neutral-40 px-4 py-5 text-base font-medium" style={sample.style}>The quick brown fox</p>
						<p className="mt-2 font-mono text-xs text-neutral-660">{sample.classes}</p>
						<p className="mt-1 text-xs text-neutral-660">{sample.style.color} on {sample.style.background}: {describe(sample.ratio)}</p>
					</div>
				))}
			</div>
		</Panel>
	);
}
