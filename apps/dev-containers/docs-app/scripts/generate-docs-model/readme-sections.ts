import type { Readme, Section } from '../../../../../apps/osw/kit/build/src/docs-model/readme';
import { headingId } from '../../../../../apps/osw/kit/docs/src/markdown/heading-id';

/** README sections whose `###` subsections are pages of their own */
const SPLIT_SECTIONS = new Set(['configuration']);

/** A subsection as a page; its `####` headings are the anchors in it */
function toSection(chunk: string): Section {
	const [title, ...lines] = chunk.split('\n');
	const body = lines.join('\n').trim();

	return {
		title: title.replaceAll('`', '').trim(),
		slug: headingId(title),
		body,
		headings: [...body.matchAll(/^#### (.+)$/gm)].map(([, text]) => ({ id: headingId(text), text })),
	};
}

/** The README's sections, with the subsections of `SPLIT_SECTIONS` right after their parent */
export const splitSubsections = ({ sections }: Readme): Section[] =>
	sections.flatMap((section) => {
		const [own, ...subsections] = SPLIT_SECTIONS.has(section.slug) ? section.body.split(/^### /m) : [section.body];

		return [{ ...section, body: own.trim(), headings: subsections.length ? [] : section.headings }, ...subsections.map(toSection)];
	});

/** `**The `.env` files follow.**` → bold around the code: the docs' inline markdown has no code inside bold text */
export const boldAroundCode = (markdown: string) =>
	markdown.replace(/\*\*([^*\n]*`[^*\n]*)\*\*/g, (_, text: string) =>
		text
			.split(/(`[^`]+`)/)
			.filter(Boolean)
			.map((part) => (part.startsWith('`') || !part.trim() ? part : part.replace(/^(\s*)(.*?)(\s*)$/, '$1**$2**$3')))
			.join(''),
	);
