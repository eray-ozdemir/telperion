import { Markdown } from '@osw/docs';
import { LiveExample } from '../example';
import type { PageDoc } from '../model';

/** The prose and the live examples of a page, in order */
export function PageBody({ page }: { page: PageDoc }) {
	return (
		<div className="max-w-3xl">
			{page.segments.map((segment, index) =>
				segment.type === 'example' ? (
					<LiveExample key={index} title={`${page.title} example`} html={segment.html} className="mt-5" />
				) : (
					<Markdown key={index} source={segment.source} headingTag="h2" size="base" anchors />
				),
			)}
		</div>
	);
}
