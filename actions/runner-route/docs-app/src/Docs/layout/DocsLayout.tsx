import type { ReactNode } from 'react';
import { DocsFooter, SidebarLayout } from '@osw/docs';
import { Code } from '@osw/react';
import { model } from '../model';
import { ActionNav } from './ActionNav';
import { Sidebar } from './Sidebar';

interface DocsLayoutProps {
	/** Slug of the current page; `''` for the overview, `undefined` when there is none */
	activeSlug?: string;
	children: ReactNode;
}

export function DocsLayout({ activeSlug, children }: DocsLayoutProps) {
	return (
		<>
			<ActionNav />
			<SidebarLayout menuLabel="Browse pages" sidebar={(onNavigate) => <Sidebar activeSlug={activeSlug} onNavigate={onNavigate} />}>
				{children}
			</SidebarLayout>
			<DocsFooter>
				Guides from the README, inputs and outputs generated from the <Code code="action.yml" /> of v{model.version}.
			</DocsFooter>
		</>
	);
}
