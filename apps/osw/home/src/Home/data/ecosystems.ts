export type EcosystemId = 'core' | 'browser' | 'frameworks' | 'node' | 'docker';

export interface Ecosystem {
	id: EcosystemId;
	label: string;
	blurb: string;
}

export const ecosystems: Ecosystem[] = [
	{ id: 'core', label: 'Core', blurb: 'Utilities and types for JavaScript and TypeScript, and reactive building blocks for work, sessions and storage.' },
	{ id: 'browser', label: 'Browser', blurb: 'Web components, charts, colour palettes, DOM helpers, analytics and cross-context messaging.' },
	{ id: 'frameworks', label: 'Frameworks', blurb: 'Building blocks for React, Angular, NestJS and Lit, and micro frontends that mix frameworks.' },
	{ id: 'node', label: 'Node & Tooling', blurb: 'Server-side helpers, Nx workspace executors and a GitHub Action for self-hosted runners.' },
	{ id: 'docker', label: 'Docker', blurb: 'Ready-to-run containers for development, releases and self-hosted runners.' },
];

export const ecosystemById = (id: EcosystemId): Ecosystem => {
	const ecosystem = ecosystems.find((e) => e.id === id);

	if (!ecosystem) throw new Error(`Unknown ecosystem: ${id}`);

	return ecosystem;
};
