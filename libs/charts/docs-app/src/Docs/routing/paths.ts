import { treeUrl } from '@osw/docs';

/** Mount path of this remote in the shell; must match the shell's `<tp-route>` */
export const BASE_PATH = '/charts';
/** The path segment of the guides, next to the charts' ids */
export const GUIDES = 'guides';

export const homePath = () => BASE_PATH;
/** Docs URLs mirror entry points: `@telperion/charts/line` → `/charts/line` */
export const chartPath = (chartId: string) => `${BASE_PATH}/${chartId}`;
export const storyPath = (chartId: string, storyId: string) => `${BASE_PATH}/${chartId}/${storyId}`;
export const guidePath = (guideId: string) => `${BASE_PATH}/${GUIDES}/${guideId}`;

export const SOURCE_URL = treeUrl('libs/charts');
