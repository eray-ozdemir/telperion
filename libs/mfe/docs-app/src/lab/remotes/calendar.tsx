import type { MfeBootstrap } from '@telperion/mfe';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { ShellContext } from '../shell-context';

function Calendar({ basePath, user }: { basePath: string; user: string }) {
	const [events, setEvents] = useState(0);

	return (
		<article>
			<h4>Calendar</h4>
			<p>
				A React app at <code>{basePath}</code>, for {user}.
			</p>
			<button type="button" className="lab-button" onClick={() => setEvents((count) => count + 1)}>
				Add an event ({events})
			</button>
		</article>
	);
}

/** A remote rendered by React */
export const bootstrap: MfeBootstrap<ShellContext> = (host, { basePath, context }) => {
	const root = createRoot(host);

	root.render(<Calendar basePath={basePath} user={context.user} />);

	return () => {
		root.unmount();
		context.log('calendar: unmounted');
	};
};
