import { useMemo, useReducer } from 'react';
import { CodeBlock } from '@osw/docs';
import { ThemePalette } from '@telperion/palette/theme-palette';
import { ColorPanel } from './ColorPanel';
import { ShadeDetails } from './ShadeDetails';
import { ShadePanel } from './ShadePanel';
import { configOf, INITIAL_STATE, reduce } from './state';
import { themeScss } from './theme-scss';

/** Change the config, see the palette `ThemePalette` computes from it: shades, text colours and contrast */
export function PalettePlayground() {
	const [state, dispatch] = useReducer(reduce, INITIAL_STATE);
	const config = useMemo(() => configOf(state), [state]);
	const palette = useMemo(() => new ThemePalette(config), [config]);

	return (
		<div className="mt-6 space-y-4">
			<ColorPanel state={state} palette={palette} dispatch={dispatch} />
			<ShadePanel state={state} palette={palette} dispatch={dispatch} />
			<ShadeDetails token={state.selected} palette={palette} scheme={state.scheme} />
			<CodeBlock code={themeScss(config)} language="scss" />
		</div>
	);
}
