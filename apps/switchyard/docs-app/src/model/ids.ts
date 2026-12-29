/** Anchor id of an example file on the examples page (`agent/groups.yaml` → `agent-groups-yaml`). React-free */
export const exampleId = (path: string) =>
	path
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

/** Anchor id of an API route (`GET /status/{file}` → `get-status-file`) */
export const routeId = (method: string, path: string) => exampleId(`${method} ${path}`);

/** Anchor id of a port's routes (`Internal` → `port-internal`) */
export const listenerId = (name: string) => `port-${exampleId(name)}`;
