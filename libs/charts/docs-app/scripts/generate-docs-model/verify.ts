import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { headingId } from '../../../../../apps/osw/kit/docs/src/markdown/heading-id';
import type { ChartsModel, PageDoc } from '../../src/Docs/model/types';
import { BASE_PATH, LIB_ROOT, WORKSPACE_ROOT } from './config';
import type { ManifestElement } from './manifest';

const GLOBAL_ATTRIBUTES = ['style', 'class', 'id', 'lang'];
const textOf = ({ segments }: PageDoc) => segments.map((segment) => (segment.type === 'example' ? segment.html : segment.source)).join('\n\n');

/** The library's non-test sources, to look names up in */
function librarySource(): string {
	const root = join(WORKSPACE_ROOT, LIB_ROOT, 'src');

	return readdirSync(root, { recursive: true, encoding: 'utf8' })
		.filter((path) => /(?<!\.(spec|stories))\.ts$/.test(path))
		.map((path) => readFileSync(join(root, path), 'utf8'))
		.join('\n');
}

/** Tags and attributes the live examples use, but the elements do not have */
function unknownMarkup(model: ChartsModel, page: PageDoc): string[] {
	const attributes = new Map(model.charts.flatMap(({ elements }) => elements).map((element) => [element.tagName, element.attributes.map(({ name }) => name)]));
	const examples = page.segments.flatMap((segment) => (segment.type === 'example' ? [segment.html] : []));

	return examples
		.flatMap((html) => [...html.matchAll(/<(tpc-[\w-]+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*>/g)])
		.flatMap(([, tag, list]) => {
			const known = attributes.get(tag);
			const used = [...list.replace(/"[^"]*"/g, '').matchAll(/[\w-]+/g)].map(([name]) => name);

			return known ? used.filter((name) => ![...known, ...GLOBAL_ATTRIBUTES].includes(name)).map((name) => `<${tag} ${name}>`) : [`<${tag}>`];
		});
}

/** Links to pages of this site that do not exist; a story below a chart is only known in the browser */
function brokenLinks(model: ChartsModel, page: PageDoc): string[] {
	const pages = new Map<string, PageDoc>([
		...model.charts.map((chart) => [`${BASE_PATH}/${chart.id}`, chart] as const),
		...model.guides.map((guide) => [`${BASE_PATH}/guides/${guide.id}`, guide] as const),
	]);

	return [...textOf(page).matchAll(/\]\((\/[^)]+)\)/g)]
		.map(([, href]) => href)
		.filter((href) => {
			const [path, anchor] = href.split('#');
			const target = pages.get(path) ?? pages.get(path.replace(/\/[^/]+$/, ''));
			const headings = target ? [...textOf(target).matchAll(/^#{2,} (.+)$/gm)].map(([, text]) => headingId(text)) : [];

			return !target || (anchor !== undefined && !headings.includes(anchor));
		});
}

/** `--tpc-*` names the library does not have; the numbered ones are built from a template there */
const unknownProperties = (source: string, page: PageDoc): string[] =>
	[...new Set(textOf(page).match(/--tpc-[a-z-]*[a-z]/g))].filter((name) => !source.includes(name));
const undocumented = (model: ChartsModel): string[] =>
	model.charts.flatMap(({ id, elements }) => [
		...(elements.length ? [] : [`${id} declares no custom elements`]),
		...elements.flatMap(({ tagName, description, attributes }) => [
			...(description ? [] : [`<${tagName}> has no description`]),
			...(attributes.length ? [] : [`<${tagName}> has no documented attributes`]),
		]),
	]);

/** What the docs say that the library does not back up; the build fails on any (`--strict`) */
export function problemsOf(model: ChartsModel, elements: ManifestElement[]): string[] {
	const source = librarySource();
	const covered = new Set(model.charts.flatMap((chart) => chart.elements.map(({ tagName }) => tagName)));

	return [
		...undocumented(model),
		...elements.filter(({ declaration }) => !covered.has(declaration.tagName ?? '')).map(({ declaration }) => `<${declaration.tagName}> is on no page`),
		...[...model.charts, ...model.guides].flatMap((page) => [
			...unknownMarkup(model, page).map((markup) => `${page.id}: ${markup} does not exist`),
			...brokenLinks(model, page).map((href) => `${page.id}: broken link ${href}`),
			...unknownProperties(source, page).map((name) => `${page.id}: ${name} does not exist`),
		]),
	];
}
