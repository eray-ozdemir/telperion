/**
 * postMessage protocol between the docs remote (inside the shell) and `preview/index.html`,
 * an iframe on the remote's own origin that draws the charts.
 *
 * The charts run in the iframe so their elements, their document-level styles and `color-scheme`
 * stay apart from the shell's page.
 */

/** Primitive arg values that survive structured cloning and URLs */
export type ArgValue = string | number | boolean;

export type ColorScheme = 'light' | 'dark';

/** What to draw: markup as typed, or a Storybook story with overrides of its args */
export type PreviewSource =
	| { type: 'html'; html: string }
	| { type: 'story'; componentId: string; storyId: string; args: Record<string, ArgValue> };

const RENDER = 'osw-charts-preview:render';
const STATE = 'osw-charts-preview:state';

/** Parent → preview: draw this */
export interface RenderMessage {
	type: typeof RENDER;
	source: PreviewSource;
	scheme: ColorScheme;
}

/** Preview → parent: how it is doing. The first one also says it is ready for render messages */
export interface StateMessage {
	type: typeof STATE;
	/** Content height, for sizing the iframe */
	height: number;
	error?: string;
}

export const renderMessage = (source: PreviewSource, scheme: ColorScheme): RenderMessage => ({ type: RENDER, source, scheme });
export const stateMessage = (height: number, error?: string): StateMessage => ({ type: STATE, height, error });

const hasType = (data: unknown, type: string) => (data as { type?: unknown } | null)?.type === type;

export const isRenderMessage = (data: unknown): data is RenderMessage => hasType(data, RENDER);
export const isStateMessage = (data: unknown): data is StateMessage => hasType(data, STATE);

/** Only primitive args are sent; objects and functions stay with the story's own defaults */
export const primitiveArgs = (args: Record<string, unknown>): Record<string, ArgValue> =>
	Object.fromEntries(Object.entries(args).filter((entry): entry is [string, ArgValue] => ['string', 'number', 'boolean'].includes(typeof entry[1])));
