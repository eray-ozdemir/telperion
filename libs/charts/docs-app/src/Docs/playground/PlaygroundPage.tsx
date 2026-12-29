import { useMemo, useState } from 'react';
import { Icon } from '@osw/react';
import { ControlsPanel, StoryHeader, useStoryArgs, type ComponentDoc, type StoryDoc } from '@osw/stories';
import { primitiveArgs, type ColorScheme, type PreviewSource } from '../../protocol/messages';
import { SchemeSwitch } from '../example';
import type { ChartDoc } from '../model';
import { PreviewFrame } from '../preview-frame';
import { chartPath } from '../routing';
import { storySnippet } from '../snippet';
import { UsagePanel } from './UsagePanel';

interface PlaygroundPageProps {
	chart: ChartDoc;
	component: ComponentDoc;
	story: StoryDoc;
}

/** A Storybook story with controls for its settings and the code for the result */
export function PlaygroundPage({ chart, component, story }: PlaygroundPageProps) {
	const { args, update, reset, changed } = useStoryArgs(story);
	const [scheme, setScheme] = useState<ColorScheme>('light');
	const snippet = useMemo(() => storySnippet(story, args), [story, args]);
	const source = useMemo<PreviewSource>(() => ({ type: 'story', componentId: component.id, storyId: story.id, args: primitiveArgs(args) }), [component, story, args]);

	return (
		<>
			<StoryHeader component={component} story={story} args={args} />

			<div className="mt-6 flex flex-wrap items-center justify-between gap-2">
				<a href={chartPath(chart.id)} className="inline-flex items-center gap-1 text-sm font-medium text-secondary-660 hover:underline">
					<Icon name="arrow_back" size={16} />
					{chart.title}: examples and API
				</a>
				<SchemeSwitch scheme={scheme} onChange={setScheme} />
			</div>
			<PreviewFrame title={`${component.title}: ${story.name}`} source={source} scheme={scheme} className="mt-3 overflow-hidden rounded-xl border border-neutral-40" />

			<div className="mt-6 grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
				<ControlsPanel story={story} args={args} changed={changed} onChange={update} onReset={reset} />
				<div className="min-w-0">
					<UsagePanel chart={chart} snippet={snippet} />
				</div>
			</div>
		</>
	);
}
