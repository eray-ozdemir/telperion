import { Inline } from '@osw/docs';
import type { PageDoc } from '../model';
import { PageBody } from './PageBody';

export function GuidePage({ guide }: { guide: PageDoc }) {
	return (
		<article>
			<p className="text-sm font-semibold text-secondary-600">Guide</p>
			<h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{guide.title}</h1>
			<p className="mt-2 max-w-2xl leading-relaxed text-neutral-660"><Inline text={guide.summary} /></p>
			<PageBody page={guide} />
		</article>
	);
}
