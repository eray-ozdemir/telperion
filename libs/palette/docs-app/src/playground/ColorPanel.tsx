import type { Dispatch } from 'react';
import { Panel, PanelAction } from '@osw/docs';
import type { ThemePalette } from '@telperion/palette/theme-palette';
import { ColorField } from './ColorField';
import { BASE_NAMES, END_NAMES, type PlaygroundAction, type PlaygroundState } from './state';

interface ColorPanelProps {
	state: PlaygroundState;
	palette: ThemePalette;
	dispatch: Dispatch<PlaygroundAction>;
}

/** The config: the base colours, the two ends, and what the dark scheme does with them */
export function ColorPanel({ state, palette, dispatch }: ColorPanelProps) {
	return (
		<Panel
			id="palette-colours"
			icon="palette"
			title="Colours"
			actions={<PanelAction icon="restart_alt" onClick={() => dispatch({ type: 'reset' })}>Reset</PanelAction>}
		>
			<div className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3">
				{[...BASE_NAMES, ...END_NAMES].map((name) => (
					<ColorField
						key={name}
						name={name}
						draft={state.drafts[name]}
						color={palette.color(name)}
						onChange={(text) => dispatch({ type: 'color', name, text })}
					/>
				))}
			</div>
			<label className="flex items-center gap-2 border-t border-neutral-40 px-4 py-3 text-sm text-neutral-900">
				<input
					type="checkbox"
					checked={state.swapEnds}
					onChange={(event) => dispatch({ type: 'swap-ends', on: event.target.checked })}
					className="accent-secondary-550"
				/>
				<span>The dark scheme swaps black and white (<code className="font-mono text-xs">$dark: swap-ends</code>)</span>
			</label>
		</Panel>
	);
}
