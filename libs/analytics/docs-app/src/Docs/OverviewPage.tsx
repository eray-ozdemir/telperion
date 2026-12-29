import { CodeBlock, CodeLine } from '@osw/docs';
import { EntryList, useApiDocs } from '@osw/api';
import { GUIDE_CATALOG } from './guides/catalog';

const usage = `import { Analytics } from '@telperion/analytics';
import { ga4 } from '@telperion/analytics/ga4';
import { map } from 'rxjs';

const analytics = new Analytics({
  // from the app's own consent state
  purposes: consent$.pipe(map(answer => ({ analytics: answer === 'granted' }))),
  // one route pattern per navigation, never the URL
  pages: routePatterns$,
  // a falsy entry is off: no id, no analytics
  providers: [measurementId && ga4({ id: measurementId })],
});

analytics.run().subscribe();`;
const PROMISES: readonly { title: string; text: string }[] = [
	{ title: 'Nothing before consent', text: 'A provider loads only after every purpose it needs is granted. When consent is taken back, it stops sending and its cookies are removed.' },
	{ title: 'Pages without ids', text: 'Page views carry the route pattern as path, address and title, and the referrer’s origin. There is no user id.' },
	{ title: 'Typed events', text: 'Custom events are declared once, so their names and parameters are checked at compile time.' },
	{ title: 'Providers as data', text: 'Every provider goes through the same flow and names its Content-Security-Policy sources.' },
];

export function OverviewPage() {
	const { model, docsPath, guidePath, entriesOf } = useApiDocs();

	return (
		<div className="max-w-4xl">
			<header>
				<p className="font-mono text-sm font-semibold text-secondary-600">{model.packageName}</p>
				<h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Analytics that waits for consent</h1>
				<p className="mt-4 max-w-2xl text-base leading-relaxed text-neutral-660">
					One RxJS flow for any framework. It takes the purposes the person granted, the pages they visit and the
					providers that are on, and does the rest. Your app keeps its own banner and its own stored answer.
				</p>
				<CodeLine code={`pnpm add ${model.packageName} rxjs`} language="sh" prompt="$" className="mt-6 max-w-md bg-neutral-10" />
			</header>

			<section aria-labelledby="usage" className="mt-12">
				<h2 id="usage" className="text-lg font-semibold tracking-tight">Three streams in, one to run</h2>
				<p className="mt-1 text-sm text-neutral-660">
					<a href={guidePath('consent')} className="text-secondary-600 underline underline-offset-2">Watch it live</a> with a provider that records
					what it would send.
				</p>
				<CodeBlock code={usage} copyable={false} className="mt-4" />
			</section>

			<section aria-labelledby="promises" className="mt-12">
				<h2 id="promises" className="text-lg font-semibold tracking-tight">What it takes care of</h2>
				<dl className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
					{PROMISES.map(({ title, text }) => (
						<div key={title}>
							<dt className="text-sm font-semibold text-neutral-900">{title}</dt>
							<dd className="mt-1 text-sm text-neutral-660">{text}</dd>
						</div>
					))}
				</dl>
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
