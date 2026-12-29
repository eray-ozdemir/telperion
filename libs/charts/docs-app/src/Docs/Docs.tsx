import { useMemo } from 'react';
import { overviewTitle, pageTitle, plainText, usePageMeta } from '@osw/docs';
import { usePathname } from '@osw/react';
import { HomePage } from './home';
import { DocsLayout, PageLayout } from './layout';
import { ChartPage, GuidePage } from './page';
import { NotFoundPage } from './pages';
import { PlaygroundPage } from './playground';
import { resolveRoute, type Route } from './routing';

function titleOf(route: Route): string {
	switch (route.type) {
		case 'chart':
		case 'guide':
			return pageTitle(route.page.title, 'charts');
		case 'playground':
			return pageTitle(route.story.name, route.page.title, 'charts');
		default:
			return overviewTitle('charts');
	}
}

function Page({ route }: { route: Route }) {
	switch (route.type) {
		case 'home':
			return <HomePage />;
		case 'chart':
			return (
				<PageLayout chartId={route.page.id}>
					<ChartPage key={route.page.id} chart={route.page} />
				</PageLayout>
			);
		case 'guide':
			return (
				<PageLayout guideId={route.page.id}>
					<GuidePage key={route.page.id} guide={route.page} />
				</PageLayout>
			);
		case 'playground':
			return (
				<PageLayout chartId={route.page.id} storyId={route.story.id}>
					{/* Keyed so each story starts from its own args (and the query string) */}
					<PlaygroundPage key={`${route.page.id}/${route.story.id}`} chart={route.page} component={route.component} story={route.story} />
				</PageLayout>
			);
		default:
			return <NotFoundPage />;
	}
}

export default function Docs() {
	const pathname = usePathname();
	const route = useMemo(() => resolveRoute(pathname), [pathname]);

	usePageMeta(titleOf(route), route, 'page' in route ? plainText(route.page.summary) : undefined);

	return (
		<DocsLayout>
			<Page route={route} />
		</DocsLayout>
	);
}
