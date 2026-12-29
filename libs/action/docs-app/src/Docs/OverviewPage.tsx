import { CodeBlock, CodeLine } from '@osw/docs';
import { EntryList, useApiDocs } from '@osw/api';
import { GUIDE_CATALOG } from './guides/catalog';

const usage = `import { action } from '@telperion/action';

const remove = action((id: string, { signal }) => api.delete(\`/members/\${id}\`, { signal }), {
  after: () => members.reload(), // awaited before the run settles
});

remove.run('42');
remove.run('42'); // ignored: the first one is still running

remove.state.subscribe(({ pending, inputs, error }) => render({ pending, inputs, error }));`;
/** What everybody writes around such work, and what it is here */
const PARTS: readonly { need: string; here: string }[] = [
	{ need: 'Is it running, and for which row?', here: 'pending and inputs' },
	{ need: 'What does a second start do?', here: 'strategy, per key with by' },
	{ need: 'Where does the error go?', here: 'error, until the next run starts' },
	{ need: 'How is it stopped?', here: 'cancel(), and an AbortSignal for the work' },
	{ need: 'When is the screen up to date again?', here: 'after, awaited before the run settles' },
	{ need: 'I need the answer of this one start', here: 'call(), a Promise' },
];

export function OverviewPage() {
	const { model, docsPath, guidePath, entriesOf } = useApiDocs();

	return (
		<div className="max-w-4xl">
			<header>
				<p className="font-mono text-sm font-semibold text-secondary-600">{model.packageName}</p>
				<h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Work with one rule for overlapping starts</h1>
				<p className="mt-4 max-w-2xl text-base leading-relaxed text-neutral-660">
					A button that must not send twice, a search where only the last text counts, a report several people ask for at once,
					a cleanup every minute. An action is such work: it can be started from several places, has one rule for overlapping
					starts, and anyone can follow its state. Built on RxJS, for the browser and the server, without a framework.
				</p>
				<CodeLine code={`pnpm add ${model.packageName} rxjs`} language="sh" prompt="$" className="mt-6 max-w-md bg-neutral-10" />
			</header>

			<section aria-labelledby="usage" className="mt-12">
				<h2 id="usage" className="text-lg font-semibold tracking-tight">Declare it once, start it anywhere</h2>
				<p className="mt-1 text-sm text-neutral-660">
					The work returns a Promise or an Observable, whose last value is the result. A rejection, an Observable error or a throw fails the run.
				</p>
				<CodeBlock code={usage} copyable={false} className="mt-4" />
			</section>

			<section aria-labelledby="parts" className="mt-12">
				<h2 id="parts" className="text-lg font-semibold tracking-tight">What you no longer write</h2>
				<div className="mt-4 overflow-x-auto rounded-xl border border-neutral-40">
					<table className="w-full text-left text-sm">
						<thead className="bg-neutral-10 text-xs font-semibold text-neutral-550">
							<tr>
								<th scope="col" className="px-4 py-2">Question</th>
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
					Angular has <a href="/ng-pack/guides/actions" className="font-medium text-secondary-660 hover:underline">actionSignal</a> in
					ng-pack, and React has <a href="/react-utils/guides/actions" className="font-medium text-secondary-660 hover:underline">useAction</a> in
					react-utils. Both are this package with the state in the framework's own form.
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
