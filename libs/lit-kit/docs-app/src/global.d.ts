declare module '*.css';

/** Guide pages: the raw markdown (`asset/source`, see webpack.config.ts) */
declare module '*.md' {
	const source: string;
	export default source;
}

/** The text of a source file (`asset/source`, see webpack.config.ts) */
declare module '*?source' {
	const source: string;
	export default source;
}
