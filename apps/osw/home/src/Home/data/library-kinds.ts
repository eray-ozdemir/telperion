import type { Library, LibraryType } from './libraries';

/** What a kind of library shows and links to. One shape for every kind, so the cards never ask which one they have. */
export interface LibraryKind {
	/** Parent folder in the monorepo */
	folder: string;
	/** Where its versions are published */
	registry: {
		label: string;
		icon: { brand: string } | { name: string };
		url: (library: Library) => string;
	};
	/** The line users copy to get it */
	install: {
		language: string;
		prompt?: string;
		code: (reference: string) => string;
	};
	/** Fixed label in place of npm's version and download counts */
	badge?: string;
}

const GITHUB = 'https://github.com';

export const libraryKinds: Record<LibraryType, LibraryKind> = {
	npm: {
		folder: 'libs',
		registry: { label: 'npm', icon: { brand: 'npm' }, url: ({ name }) => `https://www.npmjs.com/package/${name}` },
		install: { language: 'sh', prompt: '$', code: (reference) => `pnpm add ${reference}` },
	},
	docker: {
		folder: 'apps',
		registry: {
			label: 'GHCR',
			icon: { brand: 'docker' },
			url: ({ packageName }) => `${GITHUB}/orgs/telperiontech/packages/container/package/${packageName}`,
		},
		install: { language: 'sh', prompt: '$', code: (reference) => `docker pull ${reference}` },
		badge: 'ghcr.io',
	},
	action: {
		folder: 'actions',
		registry: {
			label: 'Releases',
			icon: { name: 'sell' },
			url: ({ packageName }) => `${GITHUB}/telperiontech/telperion/releases?q=${packageName}`,
		},
		install: { language: 'yaml', code: (reference) => `uses: ${reference}` },
		badge: 'GitHub Action',
	},
};
