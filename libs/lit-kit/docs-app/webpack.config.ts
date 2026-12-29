import type { Configuration } from 'webpack';
import { configureSwcForLit, docsRemoteConfig, skipWorkspaceLicense, withSitemap } from '@osw/build';
import { sitemap } from './sitemap';

/**
 * Guide pages (`*.md`) and the live element's own code (`*.ts?source`) are imported as strings. One of
 * the two or the existing rules: the compiler must not run on a file that is shown as it is written.
 */
function filesAsText(config: Configuration): void {
	config.module = {
		...config.module,
		rules: [
			{
				oneOf: [
					{ test: /\.md$/, type: 'asset/source' },
					{ resourceQuery: /^\?source$/, type: 'asset/source' },
					{ rules: config.module?.rules ?? [] },
				],
			},
		],
	};
}

export default docsRemoteConfig(
	'osw/lit-kit',
	// Legacy decorators for the lab client's messenger `@Request` stubs, and React's automatic JSX runtime
	(config) => configureSwcForLit(config, { react: true }),
	filesAsText,
	skipWorkspaceLicense,
	withSitemap(sitemap),
);
