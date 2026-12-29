import { ExternalLink } from '@osw/react';
import { Markdown, sourceUrl } from '@osw/docs';
import type { ElementDoc } from '../model';
import { ApiTable } from './ApiTable';

/** API reference of one custom element, anchored at its tag name */
export function ElementReference({ element }: { element: ElementDoc }) {
	return (
		<article id={element.tagName} className="scroll-mt-20 rounded-xl border border-neutral-40 p-5 sm:p-6">
			<header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
				<h3 className="font-mono text-lg font-semibold">
					<a href={`#${element.tagName}`} className="hover:text-secondary-660">{`<${element.tagName}>`}</a>
				</h3>
				<span className="font-mono text-xs text-neutral-550">{element.className}</span>
				<ExternalLink href={sourceUrl(element.sourcePath)} className="ml-auto text-xs font-medium text-neutral-550 hover:text-secondary-660">
					Source
				</ExternalLink>
			</header>

			<Markdown source={element.description} headingTag="h4" />
			<ApiTable title="Attributes" label="Attribute" entries={element.attributes} />
			<ApiTable title="Properties" label="Property" entries={element.properties} />
			<ApiTable title="Events" label="Event" entries={element.events} />
			<ApiTable title="CSS custom properties" label="Property" entries={element.cssProperties} />
		</article>
	);
}
