/** Fenced code, which the rewrites below leave alone */
const FENCED = /(^```[\s\S]*?^```)/m;
const CODE_SPAN = /(`[^`]+`)/;
/** Applies `transform` to the parts of `text` that `code` (one capture group) does not match */
const outside = (code: RegExp, text: string, transform: (part: string) => string) =>
	text
		.split(code)
		.map((part, index) => (index % 2 ? part : transform(part)))
		.join('');
/** ``**Without `x`**`` → ``**Without** `x` `` */
const boldAroundCode = (prose: string) =>
	prose.replace(/\*\*([^*]+)\*\*/g, (_, text: string) => outside(CODE_SPAN, text, (part) => part.replace(/^(\s*)(\S|\S[\s\S]*\S)(\s*)$/, '$1**$2**$3')));
/** `<https://example.com>` → `[https://example.com](https://example.com)` */
const autolinks = (prose: string) => prose.replace(/<(https?:\/\/[^>\s]+)>/g, '[$1]($1)');
/** `*Actions: read*` → `**Actions: read**` */
const italics = (prose: string) => prose.replace(/(?<![*\w])\*(?![*\s])([^*\n]+)\*(?![*\w])/g, '**$1**');

/**
 * Writes the inline markdown that GitHub renders and `Inline` of `@osw/docs` does not in the
 * form it does: autolinks, italics, and code inside bold text.
 */
export const plainInline = (markdown: string) =>
	outside(FENCED, markdown, (prose) => outside(CODE_SPAN, boldAroundCode(prose), (part) => italics(autolinks(part))));

const TABLE = /^\|.*\|\n(?:\|.*\|\n?)+/m;

/** The markdown before and after the first pipe table, which a generated reference takes the place of */
export function aroundFirstTable(markdown: string): { before: string; after: string } {
	const [before, after = ''] = markdown.split(TABLE);

	return { before: before.trim(), after: after.trim() };
}
