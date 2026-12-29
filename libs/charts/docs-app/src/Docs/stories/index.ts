import { createStoryRegistry, modulesOf, type ComponentDoc, type StoryDoc } from '@osw/stories';
import type { ChartDoc } from '../model';

/**
 * Story metadata for routing, controls and snippets. `?meta` makes webpack load each
 * `*.stories.ts` through `strip-side-effect-imports`, so no chart element is defined here:
 * the stories run in the preview iframe.
 */
const context = import.meta.webpackContext('../../../../src?meta', {
	recursive: true,
	regExp: /\.stories\.ts$/,
	mode: 'sync',
});
const { components } = createStoryRegistry(modulesOf(context));

export interface ChartStory {
	component: ComponentDoc;
	story: StoryDoc;
}

/** The stories of a chart, matched through the meta's `component` tag */
export const storiesOf = (chart: ChartDoc): ChartStory[] =>
	components
		.filter(({ component }) => chart.elements[0]?.tagName === component)
		.flatMap((component) => component.stories.map((story) => ({ component, story })));

export const findStory = (chart: ChartDoc, storyId: string): ChartStory | undefined => storiesOf(chart).find(({ story }) => story.id === storyId);
