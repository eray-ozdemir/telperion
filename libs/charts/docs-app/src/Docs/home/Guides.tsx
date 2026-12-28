import { HomeSection, Inline } from '@osw/docs';
import { model } from '../model';
import { guidePath } from '../routing';

export function Guides() {
	return (
		<HomeSection id="guides" title="Guides">
			<ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
				{model.guides.map((guide) => (
					<li key={guide.id} className="relative rounded-xl border border-neutral-40 p-5 transition-colors hover:border-secondary-240">
						<h3 className="font-semibold">
							<a href={guidePath(guide.id)} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-secondary-550">
								{guide.title}
							</a>
						</h3>
						<p className="mt-1 text-sm text-neutral-660"><Inline text={guide.summary} /></p>
					</li>
				))}
			</ul>
		</HomeSection>
	);
}
