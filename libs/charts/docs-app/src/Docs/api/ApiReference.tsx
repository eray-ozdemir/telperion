import { Inline } from '@osw/docs';
import type { ElementDoc } from '../model';
import { ElementReference } from './ElementReference';

/** The API of a chart and of the children it reads */
export function ApiReference({ elements }: { elements: readonly ElementDoc[] }) {
	const silent = elements.every(({ events }) => !events.length);

	return (
		<section aria-labelledby="api-title" className="mt-12">
			<h2 id="api-title" className="text-lg font-semibold tracking-tight">API reference</h2>
			<p className="mt-1 text-sm text-neutral-660">
				<Inline text={`Every attribute is also a property, in camelCase (\`long-label\` is \`longLabel\`). ${silent ? 'There are no custom events.' : ''}`} />
			</p>
			<div className="mt-4 space-y-6">
				{elements.map((element) => (
					<ElementReference key={element.tagName} element={element} />
				))}
			</div>
		</section>
	);
}
