import { model } from '../model';
import { guidePath } from '../routing';

interface GuideLinksProps {
	activeId?: string;
	onNavigate?: () => void;
}

/** The sidebar's list of guides, styled like the kit's story groups */
export function GuideLinks({ activeId, onNavigate }: GuideLinksProps) {
	return (
		<nav aria-label="Guides">
			<p className="px-2 text-xs font-semibold tracking-wide text-neutral-550 uppercase">Guides</p>
			<ul className="mt-1.5 space-y-0.5">
				{model.guides.map((guide) => (
					<li key={guide.id}>
						<a
							href={guidePath(guide.id)}
							onClick={onNavigate}
							aria-current={guide.id === activeId ? 'page' : undefined}
							className="block truncate rounded-md px-2 py-1 text-[13px] text-neutral-660 transition-colors hover:bg-neutral-20 hover:text-neutral-900 aria-[current=page]:bg-secondary-70 aria-[current=page]:font-medium aria-[current=page]:text-secondary-710"
						>
							{guide.title}
						</a>
					</li>
				))}
			</ul>
		</nav>
	);
}
