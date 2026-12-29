import { useMemo } from 'react';
import { GalleryCard, plainText } from '@osw/docs';
import type { PreviewSource } from '../../protocol/messages';
import { firstExample, type ChartDoc } from '../model';
import { PreviewFrame } from '../preview-frame';
import { chartPath } from '../routing';

/** The card is one link, so its preview takes no focus and no pointer (React 18 has no `inert` prop) */
const INERT = { inert: '' };

/** A chart's first example, linking to its page */
export function GalleryTile({ chart }: { chart: ChartDoc }) {
	const source = useMemo<PreviewSource>(() => ({ type: 'html', html: firstExample(chart) }), [chart]);

	return (
		<GalleryCard
			href={chartPath(chart.id)}
			title={chart.title}
			preview={
				<div {...INERT}>
					<PreviewFrame title={`${chart.title} preview`} source={source} height={264} />
				</div>
			}
			meta={`<${chart.elements[0]?.tagName}>`}
			summary={plainText(chart.summary)}
			cta="Examples and API"
		/>
	);
}
