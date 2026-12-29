/** Anchor id of an object of the config (`apps.<app>.export` → `key-apps-app-export`), `top-level` for the file. React-free */
export const configObjectId = (path: string) =>
	path ? `key-${path.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}` : 'top-level';

/** Anchor id of a value type on the configuration page */
export const valueTypeId = (name: string) => `type-${name}`;
