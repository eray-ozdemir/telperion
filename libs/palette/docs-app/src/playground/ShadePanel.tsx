import type { Dispatch } from 'react';
import { Panel } from '@osw/docs';
import type { ColorScheme } from '@telperion/palette/palette-config';
import { ThemePalette } from '@telperion/palette/theme-palette';
import { ShadeScale, SHADES } from './ShadeScale';
import { BASE_NAMES, type PlaygroundAction, type PlaygroundState } from './state';

interface ShadePanelProps {
	state: PlaygroundState;
	palette: ThemePalette;
	dispatch: Dispatch<PlaygroundAction>;
}

const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];
const NAMES = [...BASE_NAMES, 'neutral'];
/** The automatic text colour on every shade on screen, as a contrast test would list them */
const PAIRS = NAMES.flatMap((name) => SHADES.map((shade) => ({ text: ThemePalette.AUTO, background: `${name}-${shade}` })));

function SchemeSwitch({ scheme, onChange }: { scheme: ColorScheme; onChange: (scheme: ColorScheme) => void }) {
	return (
		<div role="group" aria-label="Colour scheme" className="flex rounded-md border border-neutral-40 p-0.5">
			{SCHEMES.map((name) => (
				<button
					key={name}
					type="button"
					aria-pressed={name === scheme}
					onClick={() => onChange(name)}
					className="rounded px-2 py-0.5 text-xs font-medium text-neutral-660 hover:text-neutral-900 aria-pressed:bg-secondary-70 aria-pressed:text-secondary-710"
				>
					{name}
				</button>
			))}
		</div>
	);
}

/** Every scale on the scheme's page colour, and what `problems()` says about the text on them */
export function ShadePanel({ state: { scheme, selected }, palette, dispatch }: ShadePanelProps) {
	const problems = palette.problems(PAIRS, [scheme]);

	return (
		<Panel
			id="palette-shades"
			icon="gradient"
			title="Shades"
			actions={<SchemeSwitch scheme={scheme} onChange={(next) => dispatch({ type: 'scheme', scheme: next })} />}
		>
			<div className="space-y-4 overflow-x-auto p-4" style={{ background: palette.color('white', scheme) }}>
				{NAMES.map((name) => (
					<ShadeScale key={name} name={name} palette={palette} scheme={scheme} selected={selected} onSelect={(token) => dispatch({ type: 'select', token })} />
				))}
			</div>
			<p role="status" className="border-t border-neutral-40 px-4 py-3 text-sm text-neutral-660">
				{problems.length
					? `Below AA (4.5) even with the better text colour: ${problems.map(({ background, ratio }) => `${background} (${ratio.toFixed(2)})`).join(', ')}.`
					: 'The automatic text colour has AA contrast (4.5) or more on every shade shown.'}
			</p>
		</Panel>
	);
}
