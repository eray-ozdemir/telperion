import type { ReactNode } from 'react';
import { Code, Icon } from '@osw/react';
import { DocsShell, navLinkClass } from '@osw/docs';
import { model } from '../model';
import { chartPath, guidePath, homePath, SOURCE_URL } from '../routing';

const LINKS = [
	{ label: 'Charts', icon: 'bar_chart', href: chartPath(model.charts[0].id) },
	{ label: 'Guides', icon: 'menu_book', href: guidePath(model.guides[0].id) },
];

export function DocsLayout({ children }: { children: ReactNode }) {
	return (
		<DocsShell
			nav={{
				name: 'charts',
				version: model.version,
				homeHref: homePath(),
				sourceUrl: SOURCE_URL,
				packageName: model.packageName,
				links: LINKS.map(({ label, icon, href }) => (
					<a key={label} href={href} className={navLinkClass}>
						<Icon name={icon} size={18} />
						{label}
					</a>
				)),
			}}
			footer={
				<>
					API generated from the source of <Code code={`${model.packageName}@${model.version}`} />; every chart on these pages is live.
				</>
			}
		>
			{children}
		</DocsShell>
	);
}
