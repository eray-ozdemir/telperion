import { CodeBlock, CodeLine } from '@osw/docs';
import { EntryList, useApiDocs } from '@osw/api';
import { GUIDE_CATALOG } from './guides/catalog';

const usage = (packageName: string) => `import { computed } from '@lit-labs/signals';
import { SignalLitElement, signalProperty } from '${packageName}';
import { html } from 'lit';

class MeterElement extends SignalLitElement {
  @signalProperty({ type: Number }) value = 0;
  @signalProperty({ type: Number }) max = 100;

  readonly #percent = computed(() => Math.round((this.value / this.max) * 100));

  protected override render() {
    return html\`\${this.#percent.get()}%\`;
  }
}`;
const sectionTitle = 'text-lg font-semibold tracking-tight';

export function OverviewPage() {
	const { model, docsPath, guidePath, entriesOf } = useApiDocs();

	return (
		<div className="max-w-4xl">
			<header>
				<p className="font-mono text-sm font-semibold text-secondary-600">{model.packageName}</p>
				<h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Lit elements on signals</h1>
				<p className="mt-4 max-w-2xl text-base leading-relaxed text-neutral-660">
					Building blocks for Lit elements that keep their state in signals: an element class that updates when a signal
					changes, a property decorator with its value in a signal, and a controller that turns an Observable or async
					iterable into one.
				</p>
				<CodeLine code={`pnpm add ${model.packageName} lit @lit-labs/signals rxjs`} language="sh" prompt="$" className="mt-6 max-w-2xl bg-neutral-10" />
			</header>

			<section aria-labelledby="usage" className="mt-12">
				<h2 id="usage" className={sectionTitle}>State in, template out</h2>
				<p className="mt-1 text-sm text-neutral-660">
					Attributes and properties are signals, a <span className="font-mono">computed</span> derives from them, and the
					element updates when what its template reads changes.
				</p>
				<CodeBlock code={usage(model.packageName)} copyable={false} className="mt-4" />
				<p className="mt-3 text-sm text-neutral-660">
					See an element <a href={`${guidePath('observing')}#live-element`} className="font-medium text-secondary-660 hover:underline">run live</a>.
				</p>
			</section>

			<section aria-labelledby="guides" className="mt-12">
				<h2 id="guides" className={sectionTitle}>Guides</h2>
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
					<h2 id={`category-${category.id}`} className={sectionTitle}>
						<a href={docsPath(category.id)} className="hover:text-secondary-660">{category.title}</a>
					</h2>
					<p className="mt-1 text-sm text-neutral-660">{category.description}</p>
					<div className="mt-4">
						<EntryList entries={entriesOf(category)} />
					</div>
				</section>
			))}
		</div>
	);
}
