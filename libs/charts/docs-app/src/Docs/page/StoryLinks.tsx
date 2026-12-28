import type { ChartDoc } from '../model';
import { storyPath } from '../routing';
import { storiesOf } from '../stories';

const chipClass =
	'inline-flex items-center rounded-full border border-neutral-40 px-2.5 py-1 text-xs font-medium text-neutral-660 transition-colors hover:border-secondary-240 hover:text-secondary-660';

/** Links to the chart's Storybook stories, each a playground with controls */
export function StoryLinks({ chart }: { chart: ChartDoc }) {
	return (
		<section aria-labelledby="playground-title" className="mt-12">
			<h2 id="playground-title" className="text-lg font-semibold tracking-tight">Playground</h2>
			<p className="mt-1 text-sm text-neutral-660">Change the settings with controls, and copy the markup for what you see.</p>
			<ul className="mt-3 flex flex-wrap gap-2">
				{storiesOf(chart).map(({ story }) => (
					<li key={story.id}>
						<a href={storyPath(chart.id, story.id)} className={chipClass}>{story.name}</a>
					</li>
				))}
			</ul>
		</section>
	);
}
