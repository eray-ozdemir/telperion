import type { SassItem, SassKind, SassParam } from './parse';

const GROUPS: readonly { kind: SassKind; title: string }[] = [
	{ kind: 'mixin', title: 'Mixins' },
	{ kind: 'function', title: 'Functions' },
	{ kind: 'variable', title: 'Variables' },
];
const FENCE = '```';
const cell = (text = '') => text.replaceAll('|', '\\|');
const code = (text: string | undefined) => (text ? `\`${cell(text)}\`` : '');
const heading = ({ kind, name }: SassItem) => (kind === 'variable' ? `$${name}` : name);
/** The type is plain text: inline code may break inside a word, which it does in a narrow column */
const paramRow = (param: SassParam) =>
	`| ${[code(`$${param.name}`), cell(param.type), param.default ? code(param.default) : 'required', cell(param.description)].join(' | ')} |`;
const paramTable = (params: readonly SassParam[]) =>
	params.length ? ['| Parameter | Type | Default | Description |', '| --- | --- | --- | --- |', ...params.map(paramRow)].join('\n') : '';
const section = (item: SassItem) =>
	[`## ${heading(item)}`, `${FENCE}scss\n${item.signature}\n${FENCE}`, item.description, paramTable(item.params)].filter(Boolean).join('\n\n');

/** The Sass API page: an index of the mixins, functions and variables, then a section for each */
export function toMarkdown(items: readonly SassItem[]): string {
	const groups = GROUPS.map(({ kind, title }) => ({ title, items: items.filter((item) => item.kind === kind) }));
	const index = groups.map(({ title, items: group }) => `- ${title}: ${group.map((item) => `[${heading(item)}](#${item.name})`).join(', ')}`);

	return [index.join('\n'), ...groups.flatMap((group) => group.items.map(section))].join('\n\n') + '\n';
}
