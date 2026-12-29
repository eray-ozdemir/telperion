import { BOLD_TOKEN, INLINE_TOKEN, LINK_TOKEN } from './inline-tokens';

/** The text a token shows: the content of code, and of a link's label or bold, which are inline markdown themselves */
const tokenText = (token: string) => {
	const [, content] = token.match(LINK_TOKEN) ?? token.match(BOLD_TOKEN) ?? [];

	return content === undefined ? token.slice(1, -1) : plainText(content);
};

/** Inline markdown as the plain text it shows, for places that cannot hold markup: links in a link, meta descriptions, search */
export const plainText = (markdown: string): string =>
	markdown
		.split(INLINE_TOKEN)
		.map((part, index) => (index % 2 ? tokenText(part) : part))
		.join('');
