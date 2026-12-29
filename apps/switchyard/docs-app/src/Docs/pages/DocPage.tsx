import type { ComponentType } from 'react';
import { Markdown } from '@osw/docs';
import type { Page, PageKind } from '../../model/types';
import { groupOf, model } from '../model';
import { AgentSettings, ApiReference, CliReference, ConfigFile, ExampleList, GroupsFile, ServerSettings } from '../reference';
import { homePath } from '../routing';
import { PrevNext } from './PrevNext';

/** Keeps names in tables on one line; a narrow screen scrolls the table instead */
const WHOLE_NAMES = '[&_td:not(:last-child)_tp-code::part(code)]:whitespace-nowrap';
/** What a page shows between its prose; guides are prose only */
const REFERENCES: Partial<Record<PageKind, ComponentType>> = {
	'server-settings': ServerSettings,
	'agent-settings': AgentSettings,
	'config-file': ConfigFile,
	'groups-file': GroupsFile,
	'http-api': ApiReference,
	cli: CliReference,
	examples: ExampleList,
};

/** A guide (a README section), one with a reference generated from Go, or the examples */
export function DocPage({ page }: { page: Page }) {
	const Reference = REFERENCES[page.kind];

	return (
		<article className={`max-w-3xl ${WHOLE_NAMES}`}>
			<nav aria-label="Breadcrumb" className="text-xs text-neutral-550">
				<a href={homePath()} className="hover:text-neutral-900">{model.name}</a>
				<span aria-hidden="true" className="mx-1.5 text-neutral-130">/</span>
				{groupOf(page.slug)}
			</nav>
			<h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{page.title}</h1>
			<Markdown source={page.markdown} headingTag="h2" anchors size="base" />
			{Reference && <Reference />}
			<Markdown source={page.after} headingTag="h2" anchors size="base" />
			<PrevNext slug={page.slug} />
		</article>
	);
}
