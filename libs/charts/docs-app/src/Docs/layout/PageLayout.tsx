import type { ReactNode } from 'react';
import { SidebarLayout } from '@osw/docs';
import { PagesSidebar, type ActivePage } from './PagesSidebar';

/** Sidebar layout of the charts, the playgrounds and the guides */
export function PageLayout({ children, ...active }: ActivePage & { children: ReactNode }) {
	return (
		<SidebarLayout menuLabel="Browse charts and guides" sidebar={(onNavigate) => <PagesSidebar {...active} onNavigate={onNavigate} />}>
			{children}
		</SidebarLayout>
	);
}
