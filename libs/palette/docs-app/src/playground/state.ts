import type { ColorScheme, PaletteConfig } from '@telperion/palette/palette-config';

/** A colour field: what is typed, and the last valid colour, which the palette is computed from */
export interface ColorDraft {
	readonly text: string;
	readonly color: string;
}

export interface PlaygroundState {
	/** The base colours and the two ends, by name */
	readonly drafts: Readonly<Record<string, ColorDraft>>;
	readonly swapEnds: boolean;
	readonly scheme: ColorScheme;
	/** Token of the shade shown in detail, e.g. `primary-700` */
	readonly selected: string;
}

export type PlaygroundAction =
	| { type: 'color'; name: string; text: string }
	| { type: 'swap-ends'; on: boolean }
	| { type: 'scheme'; scheme: ColorScheme }
	| { type: 'select'; token: string }
	| { type: 'reset' };

export const BASE_NAMES = ['primary', 'secondary', 'warning', 'danger'] as const;
export const END_NAMES = ['black', 'white'] as const;

const DEFAULTS: Readonly<Record<string, string>> = {
	primary: '#1f5aa6',
	secondary: '#1f9ea6',
	warning: '#f1c21b',
	danger: '#da1e28',
	black: '#1a1a1a',
	white: '#ffffff',
};
const HEX = /^#(?:[\da-f]{3}|[\da-f]{6})$/i;

export const isHex = (text: string) => HEX.test(text);

export const INITIAL_STATE: PlaygroundState = {
	drafts: Object.fromEntries(Object.entries(DEFAULTS).map(([name, color]) => [name, { text: color, color }])),
	swapEnds: true,
	scheme: 'light',
	selected: 'primary-700',
};

export function reduce(state: PlaygroundState, action: PlaygroundAction): PlaygroundState {
	switch (action.type) {
		case 'color': {
			const text = action.text.trim();
			const color = isHex(text) ? text : state.drafts[action.name].color;

			return { ...state, drafts: { ...state.drafts, [action.name]: { text, color } } };
		}
		case 'swap-ends':
			return { ...state, swapEnds: action.on };
		case 'scheme':
			return { ...state, scheme: action.scheme };
		case 'select':
			return { ...state, selected: action.token };
		case 'reset':
			return INITIAL_STATE;
	}
}

/** The library's config of the colours on screen */
export function configOf({ drafts, swapEnds }: PlaygroundState): PaletteConfig {
	return {
		colors: Object.fromEntries(BASE_NAMES.map((name) => [name, drafts[name].color])),
		black: drafts['black'].color,
		white: drafts['white'].color,
		dark: swapEnds ? 'swap-ends' : undefined,
	};
}
