import { tagNameMapDocsPlugin } from '../../elements/cem/tag-name-map-docs-plugin.mjs';

/**
 * Marks the classes named in `HTMLElementTagNameMap` as custom elements, with their tag. The analyzer
 * only knows `customElements.define()` and `@customElement`, and the charts use a `define()` of their own.
 */
function tagNamesPlugin() {
	return {
		name: 'osw-charts-tag-names',

		analyzePhase({ ts, node, moduleDoc, context }) {
			if (!ts.isInterfaceDeclaration(node) || node.name.text !== 'HTMLElementTagNameMap') return;

			context.tagNames ??= new Map();
			node.members.forEach((member) => context.tagNames.set(`${moduleDoc.path}::${member.type.getText()}`, member.name.text));
		},

		moduleLinkPhase({ moduleDoc, context }) {
			for (const declaration of moduleDoc.declarations ?? []) {
				const tagName = context.tagNames?.get(`${moduleDoc.path}::${declaration.name}`);

				if (tagName) Object.assign(declaration, { tagName, customElement: true });
			}
		},
	};
}

/**
 * Custom Elements Manifest of @telperion/charts, for this docs app only (`nx run osw/charts:analyze`).
 * Paths are relative to `libs/charts`. The charts are documented on their `HTMLElementTagNameMap`
 * entries, the same convention as @telperion/elements, so its analyzer plugin is reused.
 */
export default {
	globs: ['src/**/*.ts'],
	exclude: ['src/**/*.spec.ts', 'src/**/*.stories.ts', 'src/**/index.ts', 'src/stories/**', 'src/testing/**'],
	outdir: 'docs-app/src/generated',
	litelement: true,
	dependencies: false,
	packagejson: false,
	plugins: [tagNamesPlugin(), tagNameMapDocsPlugin()],
};
