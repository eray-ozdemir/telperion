import type { MfeBootstrap } from '@telperion/mfe';
import type { ShellContext } from '../shell-context';

/** The remote whose first download fails, see `Remotes` */
export const bootstrap: MfeBootstrap<ShellContext> = (host, { basePath, context }) => {
	host.innerHTML = `<article><h4>Reports</h4><p>Up on the second try, at <code>${basePath}</code>.</p></article>`;

	return () => context.log('reports: unmounted');
};
