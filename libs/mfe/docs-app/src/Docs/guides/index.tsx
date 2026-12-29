import type { ReactNode } from 'react';
import { GuideArticle, type ApiGuide } from '@osw/api';
import { LiveDemo } from '../lab';
import { GUIDE_CATALOG, type GuideId } from './catalog';
import angular from './content/angular.md';
import loaders from './content/loaders.md';
import remote from './content/remote.md';
import shell from './content/shell.md';
import states from './content/states.md';

const CONTENT: Record<GuideId, { source: string; demos?: Record<string, ReactNode> }> = {
	remote: { source: remote },
	shell: { source: shell, demos: { shell: <LiveDemo /> } },
	loaders: { source: loaders },
	states: { source: states },
	angular: { source: angular },
};

/** The guide pages for `createApiDocs`, from the catalog and their markdown */
export const guides: readonly ApiGuide[] = GUIDE_CATALOG.map(({ id, title, summary }) => ({
	id,
	title,
	summary,
	page: () => <GuideArticle title={title} summary={summary} {...CONTENT[id]} />,
}));
