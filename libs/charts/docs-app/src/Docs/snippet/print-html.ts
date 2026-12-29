const escapeText = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeAttribute = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const indent = (text: string) => text.replace(/^/gm, '  ');
const openTag = (element: Element) =>
	`<${[element.localName, ...[...element.attributes].map(({ name, value }) => (value ? `${name}="${escapeAttribute(value)}"` : name))].join(' ')}>`;

function printNode(node: Node): string {
	if (!(node instanceof Element)) return escapeText(node.textContent?.trim() ?? '');

	const children = printNodes(node);
	const body = node.children.length ? `\n${indent(children)}\n` : children;

	return `${openTag(node)}${body}</${node.localName}>`;
}

/** The children of `parent` as indented HTML, one element per line, without comments and blank text */
export const printNodes = (parent: Node): string =>
	[...parent.childNodes]
		.filter((node) => !(node instanceof Comment))
		.map(printNode)
		.filter(Boolean)
		.join('\n');
