import type { ChartDoc, ChartsModel } from '../../src/Docs/model/types';
import { AXIS_CHART_CLASS, CHARTS, CHILDREN_FOLDER, GUIDES, LIB_ROOT, PACKAGE_NAME } from './config';
import { readPage } from './content';
import type { ManifestElement } from './manifest';
import { toElementDoc } from './to-element-doc';

const inFolder = (elements: ManifestElement[], folder: string) => elements.filter(({ path }) => path.startsWith(`src/${folder}/`));

function chartDoc(elements: ManifestElement[], id: string): ChartDoc {
	const own = inFolder(elements, id);
	const readsChildren = own.some(({ declaration }) => declaration.superclass?.name === AXIS_CHART_CLASS);

	return {
		...readPage('charts', id),
		importPath: `${PACKAGE_NAME}/${id}`,
		sourcePath: `${LIB_ROOT}/src/${id}`,
		elements: [...own, ...(readsChildren ? inFolder(elements, CHILDREN_FOLDER) : [])].map(toElementDoc),
	};
}

export const buildModel = (elements: ManifestElement[], version: string): ChartsModel => ({
	packageName: PACKAGE_NAME,
	version,
	charts: CHARTS.map((id) => chartDoc(elements, id)),
	guides: GUIDES.map((id) => readPage('guides', id)),
});
