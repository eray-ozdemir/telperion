import { StorySidebar, type ComponentDoc } from '@osw/stories';
import { model } from '../model';
import { chartPath, storyPath } from '../routing';
import { storiesOf } from '../stories';
import { GuideLinks } from './GuideLinks';

export interface ActivePage {
	chartId?: string;
	storyId?: string;
	guideId?: string;
}

/** The kit's sidebar lists stories by component; here each chart is one group */
const GROUPS: ComponentDoc[] = model.charts.map((chart) => ({
	id: chart.id,
	title: chart.title,
	path: chart.title,
	stories: storiesOf(chart).map(({ story }) => story),
}));

/** The guides, then every chart (its docs) with its stories (its playgrounds) */
export function PagesSidebar({ chartId, storyId, guideId, onNavigate }: ActivePage & { onNavigate?: () => void }) {
	return (
		<>
			<GuideLinks activeId={guideId} onNavigate={onNavigate} />
			<div className="mt-5">
				<StorySidebar
					components={GROUPS}
					label="Charts"
					componentHref={chartPath}
					storyHref={storyPath}
					activeComponentId={chartId}
					activeStoryId={storyId}
					onNavigate={onNavigate}
				/>
			</div>
		</>
	);
}
