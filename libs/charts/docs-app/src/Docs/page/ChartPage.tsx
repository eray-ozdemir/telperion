import { ExternalLink } from '@osw/react';
import { CodeLine, Inline, sideEffectImport, treeUrl } from '@osw/docs';
import { ApiReference } from '../api';
import type { ChartDoc } from '../model';
import { PageBody } from './PageBody';
import { StoryLinks } from './StoryLinks';

/** Docs of one kind of chart: live examples, playgrounds and API */
export function ChartPage({ chart }: { chart: ChartDoc }) {
	return (
		<article>
			<header>
				<p className="font-mono text-sm font-semibold text-secondary-600">{`<${chart.elements[0]?.tagName}>`}</p>
				<h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{chart.title}</h1>
				<p className="mt-2 max-w-2xl leading-relaxed text-neutral-660"><Inline text={chart.summary} /></p>
				<CodeLine code={sideEffectImport(chart.importPath)} language="ts" className="mt-4 max-w-xl" />
				<p className="mt-3 text-xs text-neutral-550">
					<ExternalLink href={treeUrl(chart.sourcePath)} className="font-medium hover:text-secondary-660">Source</ExternalLink>
				</p>
			</header>

			<PageBody page={chart} />
			<StoryLinks chart={chart} />
			<ApiReference elements={chart.elements} />
		</article>
	);
}
