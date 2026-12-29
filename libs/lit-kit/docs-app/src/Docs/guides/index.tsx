import type { ReactNode } from 'react';
import { GuideArticle, type ApiGuide } from '@osw/api';
import { LiveElement } from '../demo/LiveElement';
import { GUIDE_CATALOG, type GuideId } from './catalog';
import observing from './content/observing.md';
import publishedElements from './content/published-elements.md';
import signalElements from './content/signal-elements.md';
import signalProperty from './content/signal-property.md';

const CONTENT: Record<GuideId, { source: string; demos?: Record<string, ReactNode> }> = {
	'signal-elements': { source: signalElements },
	'signal-property': { source: signalProperty },
	observing: { source: observing, demos: { 'live-element': <LiveElement /> } },
	'published-elements': { source: publishedElements },
};

/** The guide pages for `createApiDocs`, from the catalog and their markdown */
export const guides: readonly ApiGuide[] = GUIDE_CATALOG.map(({ id, title, summary }) => ({
	id,
	title,
	summary,
	page: () => <GuideArticle title={title} summary={summary} {...CONTENT[id]} />,
}));
