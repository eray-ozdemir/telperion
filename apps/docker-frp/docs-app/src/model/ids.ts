/** Anchor id of an example file on the examples page (`frps-tls.toml` → `frps-tls-toml`). React-free */
export const exampleId = (path: string) =>
	path
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
