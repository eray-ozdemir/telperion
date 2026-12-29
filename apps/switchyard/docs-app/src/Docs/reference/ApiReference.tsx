import type { ReactNode } from 'react';
import { Markdown } from '@osw/docs';
import { Code } from '@osw/react';
import { listenerId, routeId } from '../../model/ids';
import type { ApiRoute, Listener } from '../../model/types';
import { model } from '../model';
import { FieldTable } from './FieldTable';
import { Pill } from './Pill';

function Detail({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
			<dt className="w-16 shrink-0 text-xs font-semibold tracking-wide text-neutral-550 uppercase">{label}</dt>
			<dd className="flex min-w-0 flex-wrap gap-1.5">{children}</dd>
		</div>
	);
}

function RouteCard({ route }: { route: ApiRoute }) {
	return (
		<article id={routeId(route.method, route.path)} className="scroll-mt-20 rounded-xl border border-neutral-40 p-4">
			<h3 className="flex flex-wrap items-center gap-2 font-mono text-sm">
				<Pill tone={route.method === 'GET' ? 'secondary' : 'primary'} mono>{route.method}</Pill>
				<span className="break-all text-neutral-900">{route.path}</span>
				{route.needsGitHub && <Pill>with github in the config</Pill>}
			</h3>
			<Markdown source={route.description} />
			<dl className="mt-3 space-y-1.5 text-sm">
				{route.query.length > 0 && <Detail label="Query">{route.query.map((name) => <Code key={name} code={`?${name}=`} />)}</Detail>}
				<Detail label="Status">{route.statuses.map((status) => <Code key={status} code={`${status}`} />)}</Detail>
			</dl>
			{route.body.length > 0 && <FieldTable fields={route.body} className="mt-4" />}
		</article>
	);
}

function ListenerSection({ listener }: { listener: Listener }) {
	const id = listenerId(listener.name);

	return (
		<section aria-labelledby={id} className="mt-10">
			<h2 id={id} className="scroll-mt-20 text-lg font-semibold tracking-tight">{listener.name} (port {listener.port})</h2>
			<Markdown source={listener.access} size="base" />
			<div className="mt-4 space-y-3">
				{listener.routes.map((route) => <RouteCard key={`${route.method} ${route.path}`} route={route} />)}
			</div>
		</section>
	);
}

/** The HTTP API by port: routes from `internal/api`, described by their handlers, bodies from the structs these decode */
export function ApiReference() {
	return <>{model.api.map((listener) => <ListenerSection key={listener.name} listener={listener} />)}</>;
}
