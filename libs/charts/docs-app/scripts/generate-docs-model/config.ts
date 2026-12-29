import { join } from 'node:path';

export const WORKSPACE_ROOT = join(__dirname, '../../../../..');
export const LIB_ROOT = 'libs/charts';
export const APP_ROOT = `${LIB_ROOT}/docs-app`;
export const MANIFEST_PATH = `${APP_ROOT}/src/generated/custom-elements.json`;
export const DEFAULT_OUT = `${APP_ROOT}/src/generated/charts-model.json`;
export const PACKAGE_NAME = '@telperion/charts';
export const TAG_PREFIX = 'charts-v';
/** Must match `BASE_PATH` in `src/Docs/routing/paths.ts` */
export const BASE_PATH = '/charts';

/** Pages of `content/charts`, in display order; the id is also the library's entry point */
export const CHARTS = ['columns', 'bars', 'line', 'area', 'sparkline', 'meter'];
/** Pages of `content/guides`, in display order */
export const GUIDES = ['data', 'colours', 'accessibility', 'engines'];

/** The base class of the charts that read `<tpc-category>` and `<tpc-series>` children, and their folder */
export const AXIS_CHART_CLASS = 'AxisChartElement';
export const CHILDREN_FOLDER = 'data';
