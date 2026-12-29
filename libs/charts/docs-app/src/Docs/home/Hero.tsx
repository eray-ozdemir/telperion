import { ExternalLink, Icon } from '@osw/react';
import { CodeLine, primaryButtonClass, secondaryButtonClass } from '@osw/docs';
import { LiveExample } from '../example';
import { INSTALL_COMMAND, model } from '../model';
import { guidePath, SOURCE_URL } from '../routing';

const EXAMPLE = `<tpc-columns label="Partner sales" currency="EUR">
  <tpc-category label="Acme"></tpc-category>
  <tpc-category label="Globex"></tpc-category>
  <tpc-category label="Initech"></tpc-category>
  <tpc-series name="Invoiced" values="420000 310000 275000"></tpc-series>
  <tpc-series name="Paid" values="400000 250000 275000"></tpc-series>
</tpc-columns>`;

export function Hero() {
	return (
		<section className="border-b border-neutral-40 bg-linear-to-b from-secondary-10 to-white">
			<div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_34rem] lg:py-24">
				<div className="min-w-0">
					<p className="font-mono text-sm font-semibold text-secondary-600">{model.packageName}</p>
					<h1 className="mt-3 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Charts you write as HTML</h1>
					<p className="mt-5 max-w-xl text-lg leading-relaxed text-neutral-660">
						Columns, bars, lines, areas, sparklines and meters as custom elements. The colours, the axis, the tooltip, keyboard access and
						dark mode are taken care of; you bring the data.
					</p>

					<CodeLine code={INSTALL_COMMAND} language="sh" prompt="$" className="mt-8 max-w-md" />

					<div className="mt-6 flex flex-wrap gap-3">
						<a href={guidePath(model.guides[0].id)} className={primaryButtonClass}>
							<Icon name="menu_book" size={18} />
							Read the docs
						</a>
						<ExternalLink href={SOURCE_URL} className={secondaryButtonClass}>
							<Icon brand="github" size={16} />
							Source
						</ExternalLink>
					</div>
				</div>

				<LiveExample title="Partner sales" html={EXAMPLE} className="min-w-0 shadow-2xl shadow-secondary-500/15" />
			</div>
		</section>
	);
}
