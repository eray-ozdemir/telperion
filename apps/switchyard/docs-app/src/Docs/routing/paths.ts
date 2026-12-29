import { treeUrl } from '@osw/docs';
import { BASE_PATH } from '../base-path';

export { BASE_PATH };

export const homePath = () => BASE_PATH;
export const pagePath = (slug: string) => `${BASE_PATH}/${slug}`;

export const SOURCE_URL = treeUrl('apps/switchyard');
/** The docs of the project this one works with */
export { BASE_PATH as RUNNER_ROUTE_PATH } from '../../../../../../actions/runner-route/docs-app/src/Docs/base-path';
