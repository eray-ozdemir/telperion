import type { ReactNode } from 'react';
import { GuideArticle, type ApiGuide } from '@osw/api';
import { LiveDemo } from '../lab';
import { GUIDE_CATALOG, type GuideId } from './catalog';
import browserAndServer from './content/browser-and-server.md';
import followingState from './content/following-state.md';
import overlappingStarts from './content/overlapping-starts.md';

const CONTENT: Record<GuideId, { source: string; demos?: Record<string, ReactNode> }> = {
	'overlapping-starts': { source: overlappingStarts, demos: { strategies: <LiveDemo /> } },
	'following-state': { source: followingState },
	'browser-and-server': { source: browserAndServer },
};

/** The guide pages for `createApiDocs`, from the catalog and their markdown */
export const guides: readonly ApiGuide[] = GUIDE_CATALOG.map(({ id, title, summary }) => ({
	id,
	title,
	summary,
	page: () => <GuideArticle title={title} summary={summary} {...CONTENT[id]} />,
}));

export { GUIDE_CATALOG } from './catalog';
