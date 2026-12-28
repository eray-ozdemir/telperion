import { CodeBlock, CodeLine } from '@osw/docs';
import { EntryList, useApiDocs } from '@osw/api';
import { GUIDE_CATALOG } from './guides/catalog';

const usage = `import { ReactiveWebLocalStorage } from '@telperion/reactive-storage/reactive-web-local-storage';
import { createSession, storedSession } from '@telperion/session';

const session = createSession({
  source: storedSession<Grant>(new ReactiveWebLocalStorage('my-app'), 'session'),
  identity: grant => grant.user.id,
  renew: grant => auth.renew(grant.refreshToken), // new data, or null when the session is over
});

session.state$.subscribe(state => render(state)); // unknown, none or active

await session.start(grant); // after a sign-in
await session.end();`;
/** What goes wrong around a sign-in, and what the session does about it */
const PARTS: readonly { need: string; here: string }[] = [
	{ need: 'Nobody knows yet whether there is a session', here: 'The state is unknown: show neither the app nor the sign-in page' },
	{ need: 'Ten requests fail together', here: 'One renewal, then each is sent once more' },
	{ need: 'Two tabs renew at the same time', here: 'One does, the other takes what it saved' },
	{ need: 'Somebody signs out in another tab', here: 'Every tab hears of it, and knows it was elsewhere' },
	{ need: 'The connection is lost', here: 'The session stays, with the error next to it' },
	{ need: 'Somebody signs out during a renewal', here: 'The renewal is not saved' },
];

export function OverviewPage() {
	const { model, docsPath, guidePath, entriesOf } = useApiDocs();

	return (
		<div className="max-w-4xl">
			<header>
				<p className="font-mono text-sm font-semibold text-secondary-600">{model.packageName}</p>
				<h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">The session of an app</h1>
				<p className="mt-4 max-w-2xl text-base leading-relaxed text-neutral-660">
					Whether there is one, whose it is, why it ended, and one renewal for everybody who needs it. A session can come from a
					cookie, a store, the main process of a desktop app or a plain function. Built on RxJS, without a framework; HTTP is a
					layer of its own.
				</p>
				<CodeLine code={`pnpm add ${model.packageName} rxjs`} language="sh" prompt="$" className="mt-6 max-w-md bg-neutral-10" />
			</header>

			<section aria-labelledby="usage" className="mt-12">
				<h2 id="usage" className="text-lg font-semibold tracking-tight">One place that knows</h2>
				<p className="mt-1 text-sm text-neutral-660">
					The data is your own type: whatever your server gives after a sign-in.
				</p>
				<CodeBlock code={usage} copyable={false} className="mt-4" />
			</section>

			<section aria-labelledby="parts" className="mt-12">
				<h2 id="parts" className="text-lg font-semibold tracking-tight">What it takes care of</h2>
				<div className="mt-4 overflow-x-auto rounded-xl border border-neutral-40">
					<table className="w-full text-left text-sm">
						<thead className="bg-neutral-10 text-xs font-semibold text-neutral-550">
							<tr>
								<th scope="col" className="px-4 py-2">What happens</th>
								<th scope="col" className="px-4 py-2">{model.packageName}</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-neutral-20">
							{PARTS.map((row) => (
								<tr key={row.need}>
									<th scope="row" className="px-4 py-2 font-medium text-neutral-900">{row.need}</th>
									<td className="px-4 py-2 text-neutral-660">{row.here}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</section>

			<section aria-labelledby="frameworks" className="mt-12">
				<h2 id="frameworks" className="text-lg font-semibold tracking-tight">With a framework</h2>
				<p className="mt-1 text-sm text-neutral-660">
					Angular has <a href="/ng-pack/session" className="font-medium text-secondary-660 hover:underline">ng-pack/session</a>: a
					signal, route guards and an interceptor. React
					has <a href="/react-utils/hooks/session.hook" className="font-medium text-secondary-660 hover:underline">useSession</a> in
					react-utils. For plain requests there is <a href={guidePath('fetch')} className="font-medium text-secondary-660 hover:underline">sessionFetch</a>.
				</p>
			</section>

			<section aria-labelledby="guides" className="mt-12">
				<h2 id="guides" className="text-lg font-semibold tracking-tight">Guides</h2>
				<ul className="mt-4 grid gap-3 sm:grid-cols-2">
					{GUIDE_CATALOG.map((guide) => (
						<li key={guide.id}>
							<a href={guidePath(guide.id)} className="block h-full rounded-xl border border-neutral-40 p-4 transition-colors hover:border-secondary-240">
								<span className="text-sm font-semibold text-neutral-900">{guide.title}</span>
								<span className="mt-1 block text-sm text-neutral-660">{guide.summary}</span>
							</a>
						</li>
					))}
				</ul>
			</section>

			{model.categories.map((category) => (
				<section key={category.id} aria-labelledby={`category-${category.id}`} className="mt-12">
					<h2 id={`category-${category.id}`} className="text-lg font-semibold tracking-tight">
						<a href={docsPath(category.id)} className="hover:text-secondary-660">{category.title}</a>
					</h2>
					{category.description && <p className="mt-1 text-sm text-neutral-660">{category.description}</p>}
					<div className="mt-4">
						<EntryList entries={entriesOf(category)} />
					</div>
				</section>
			))}
		</div>
	);
}
