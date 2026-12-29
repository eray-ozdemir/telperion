import type { ApiEntry, ElementDoc } from '../../src/Docs/model/types';
import { LIB_ROOT } from './config';
import type { CemMember, CemNamed, ManifestElement } from './manifest';

const cleanText = (text = '') => text.replace(/\r\n?/g, '\n').replace(/\{@link\s+([^}\s|]+)[^}]*\}/g, '`$1`').trim();
/** `long-label` → `longLabel` */
const fieldOf = (attribute: string) => attribute.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
/** `` `<tpc-line>`: a line chart `` → `A line chart`: the page already shows the tag */
const withoutTag = (text: string) => text.replace(/^`<[\w-]+>`:\s*(\w)/, (_, first: string) => first.toUpperCase());
/** An inherited property that starts with the tags it is for (`` `<tpc-columns>`, `<tpc-bars>`: … ``) */
const isForOthers = ({ description = '' }: CemNamed, tagName: string) => /^(`<[\w-]+>`(, )?)+:/.test(description) && !description.includes(`<${tagName}>`);
const byName = (a: ApiEntry, b: ApiEntry) => a.name.localeCompare(b.name);
/** Private, protected, static and undocumented members are not public API */
const isPublicField = (member: CemMember) =>
	member.kind === 'field' && !member.static && !member.privacy && !/^[#_[]/.test(member.name) && !!(member.description ?? member.type);
const toEntry = (item: CemNamed & { readonly?: boolean }): ApiEntry => ({
	name: item.name,
	type: item.type?.text,
	default: item.default,
	description: cleanText(item.description ?? item.summary) || undefined,
	readonly: item.readonly || undefined,
});

/** The docs view of one element: attributes take their type and default from the property they set */
export function toElementDoc({ path, declaration }: ManifestElement): ElementDoc {
	const fields = new Map((declaration.members ?? []).filter(isPublicField).map((member) => [member.name, member]));
	const attributes = (declaration.attributes ?? []).filter(({ description }) => description);
	const attributeFields = new Set((declaration.attributes ?? []).map(({ name, fieldName }) => fieldName ?? fieldOf(name)));

	return {
		tagName: declaration.tagName ?? '',
		className: declaration.name,
		description: withoutTag(cleanText(declaration.description ?? declaration.summary)),
		sourcePath: `${LIB_ROOT}/${path}`,
		attributes: attributes.map((attribute) => {
			const field = fields.get(attribute.fieldName ?? fieldOf(attribute.name));

			return toEntry({ ...attribute, type: field?.type ?? attribute.type, default: field?.default ?? attribute.default });
		}).sort(byName),
		properties: [...fields.values()].filter((field) => !attributeFields.has(field.name) && !isForOthers(field, declaration.tagName ?? '')).map(toEntry),
		events: (declaration.events ?? []).filter(({ name }) => name).map(toEntry),
		cssProperties: (declaration.cssProperties ?? []).map(toEntry),
	};
}
