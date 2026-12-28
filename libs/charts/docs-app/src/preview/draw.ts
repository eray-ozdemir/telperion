import { decoratedStory } from '@osw/stories/core';
import { render } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import type { PreviewSource, RenderMessage } from '../protocol/messages';
import { registry } from './registry';

/** Every kind of source as something lit renders */
const TEMPLATES: { [T in PreviewSource['type']]: (source: Extract<PreviewSource, { type: T }>) => unknown } = {
	// Safe here: the page's Content-Security-Policy keeps scripts in the markup from running
	html: ({ html }) => unsafeHTML(html),
	story: ({ componentId, storyId, args }) => {
		const component = registry.getComponent(componentId);
		const story = component && registry.getStory(component, storyId);

		if (!story) throw new Error(`Unknown story ${componentId}/${storyId}`);

		return decoratedStory(story, { ...story.args, ...args });
	},
};

/** Draws a source into `container`; returns what went wrong, if anything did */
export function draw({ source, scheme }: RenderMessage, container: HTMLElement): string | undefined {
	document.documentElement.style.colorScheme = scheme;

	try {
		render((TEMPLATES[source.type] as (source: PreviewSource) => unknown)(source), container);

		return undefined;
	} catch (error) {
		return error instanceof Error ? error.message : String(error);
	}
}
