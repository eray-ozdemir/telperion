import { BASE_PATH } from '../Docs/base-path';

/** Where a docs site's pages come from. React-free: this site's generator and the Switchyard docs' one read it */
export interface DocsSite {
	/** Nx project and folder name of the documented app or action */
	name: string;
	/** Workspace-relative folder of the README */
	root: string;
	/** Mount path in the shell */
	basePath: string;
	/** README sections (`##`) whose `###` subsections are pages of their own */
	split: string[];
}

export const RUNNER_ROUTE_SITE: DocsSite = {
	name: 'runner-route',
	root: 'actions/runner-route',
	basePath: BASE_PATH,
	split: ['config'],
};
