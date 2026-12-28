import type { DocsSite } from '../../../../../actions/runner-route/docs-app/src/model/site';
import { BASE_PATH } from '../Docs/base-path';

/** Where this site's pages come from; the runner-route docs' generator reads it too, to link here. React-free */
export const SWITCHYARD_SITE: DocsSite = {
	name: 'switchyard',
	root: 'apps/switchyard',
	basePath: BASE_PATH,
	split: ['server', 'agent', 'runner-route'],
};
