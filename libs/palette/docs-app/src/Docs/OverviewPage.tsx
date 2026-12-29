import { CodeBlock, CodeLine } from '@osw/docs';
import { EntryList, useApiDocs } from '@osw/api';
import { GUIDE_CATALOG } from './guides/catalog';

const sass = (packageName: string) => `@use 'pkg:${packageName}/palette' as palette;

:root {
  color-scheme: light dark;

  @include palette.palette((primary: #1f5aa6, danger: #da1e28), $black: #111111);
  @include palette.schemes((text: (black, neutral-40), background: (neutral-40, neutral-910)));
}

.badge {
  background: var(--tp-color-primary-700);
  color: palette.auto-text('var(--tp-color-primary-700)', #111111);
}`;
const test = (packageName: string) => `import { ThemePalette } from '${packageName}';

const palette = new ThemePalette({ colors: { primary: '#1f5aa6' }, black: '#111111' });

palette.color('primary-300'); // '#789bcc'
palette.problems([{ text: 'auto', background: 'primary-700' }]); // []: readable in light and dark`;
const sectionTitle = 'text-lg font-semibold tracking-tight';

export function OverviewPage() {
	const { model, docsPath, guidePath, entriesOf } = useApiDocs();

	return (
		<div className="max-w-4xl">
			<header>
				<p className="font-mono text-sm font-semibold text-secondary-600">{model.packageName}</p>
				<h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">A colour palette from a few base colours</h1>
				<p className="mt-4 max-w-2xl text-base leading-relaxed text-neutral-660">
					A Sass mixin writes every shade, a neutral scale and colours for light and dark as CSS custom properties. The
					text on each colour is computed from its background. The same palette in TypeScript checks the contrast in your
					tests.
				</p>
				<CodeLine code={`pnpm add ${model.packageName}`} language="sh" prompt="$" className="mt-6 max-w-md bg-neutral-10" />
				<p className="mt-4 text-sm text-neutral-660">
					Try your own colours in the <a href={guidePath('playground')} className="font-medium text-secondary-660 hover:underline">playground</a>.
				</p>
			</header>

			<section aria-labelledby="sass" className="mt-12">
				<h2 id="sass" className={sectionTitle}>Write it in Sass</h2>
				<p className="mt-1 text-sm text-neutral-660">
					Each base colour gets shades from 10 to 990, mixed in OKLab. The names are those that{' '}
					<a href="/elements" className="font-medium text-secondary-660 hover:underline">@telperion/elements</a> reads.
				</p>
				<CodeBlock code={sass(model.packageName)} language="scss" copyable={false} className="mt-4" />
			</section>

			<section aria-labelledby="typescript" className="mt-12">
				<h2 id="typescript" className={sectionTitle}>Check it in TypeScript</h2>
				<p className="mt-1 text-sm text-neutral-660">The same colours from the same config, without a browser.</p>
				<CodeBlock code={test(model.packageName)} copyable={false} className="mt-4" />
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
