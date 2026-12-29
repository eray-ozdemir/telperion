import type { ReactNode } from 'react';
import { GuideArticle, type ApiGuide } from '@osw/api';
import { LiveDemo } from '../lab';
import { GUIDE_CATALOG, type GuideId } from './catalog';
import codeSignIn from './content/code-sign-in.md';
import creating from './content/creating.md';
import facets from './content/facets.md';
import fetch from './content/fetch.md';
import renewal from './content/renewal.md';
import signOut from './content/sign-out.md';

const CONTENT: Record<GuideId, { source: string; demos?: Record<string, ReactNode> }> = {
	creating: { source: creating },
	'code-sign-in': { source: codeSignIn },
	renewal: { source: renewal, demos: { renewal: <LiveDemo /> } },
	'sign-out': { source: signOut },
	facets: { source: facets },
	fetch: { source: fetch },
};

/** The guide pages for `createApiDocs`, from the catalog and their markdown */
export const guides: readonly ApiGuide[] = GUIDE_CATALOG.map(({ id, title, summary }) => ({
	id,
	title,
	summary,
	page: () => <GuideArticle title={title} summary={summary} {...CONTENT[id]} />,
}));

export { GUIDE_CATALOG } from './catalog';
