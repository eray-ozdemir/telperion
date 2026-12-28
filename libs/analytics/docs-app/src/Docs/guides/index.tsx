import type { ReactNode } from 'react';
import { GuideArticle, type ApiGuide } from '@osw/api';
import { LiveDemo } from '../lab';
import { GUIDE_CATALOG, type GuideId } from './catalog';
import angular from './content/angular.md';
import consent from './content/consent.md';
import csp from './content/csp.md';
import events from './content/events.md';
import ga4 from './content/ga4.md';
import pageViews from './content/page-views.md';
import providers from './content/providers.md';
import testing from './content/testing.md';

const CONTENT: Record<GuideId, { source: string; demos?: Record<string, ReactNode> }> = {
	consent: { source: consent, demos: { consent: <LiveDemo /> } },
	'page-views': { source: pageViews },
	events: { source: events },
	ga4: { source: ga4 },
	csp: { source: csp },
	providers: { source: providers },
	testing: { source: testing },
	angular: { source: angular },
};

/** The guide pages for `createApiDocs`, from the catalog and their markdown */
export const guides: readonly ApiGuide[] = GUIDE_CATALOG.map(({ id, title, summary }) => ({
	id,
	title,
	summary,
	page: () => <GuideArticle title={title} summary={summary} {...CONTENT[id]} />,
}));
