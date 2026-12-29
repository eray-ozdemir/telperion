import { CodeBlock, Panel, sideEffectImport } from '@osw/docs';
import type { ChartDoc } from '../model';
import type { StorySnippet } from '../snippet';

interface UsagePanelProps {
	chart: ChartDoc;
	snippet: StorySnippet;
}

/** How to load the chart, plus the code of the current setup */
export function UsagePanel({ chart, snippet }: UsagePanelProps) {
	const steps = [
		{ title: 'Load the element', code: sideEffectImport(chart.importPath), language: 'ts' },
		{ title: 'Copy the markup for this setup', code: snippet.html, language: 'html' },
		{ title: 'Set the data', code: snippet.js, language: 'ts' },
	].filter(({ code }) => code);

	return (
		<Panel id="usage" icon="code" title="Use it">
			<ol className="space-y-3 p-4">
				{steps.map(({ title, code, language }, index) => (
					<li key={title}>
						<p className="mb-1.5 text-xs font-medium text-neutral-550">{index + 1}. {title}</p>
						<CodeBlock code={code} language={language} />
					</li>
				))}
			</ol>
		</Panel>
	);
}
