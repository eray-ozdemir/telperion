import { pathSegments } from '@osw/docs';
import { getChart, getGuide, type ChartDoc, type PageDoc } from '../model';
import { findStory, type ChartStory } from '../stories';
import { BASE_PATH, GUIDES } from './paths';

export type Route =
	| { type: 'home' }
	| { type: 'chart'; page: ChartDoc }
	| { type: 'guide'; page: PageDoc }
	| ({ type: 'playground'; page: ChartDoc } & ChartStory)
	| { type: 'not-found' };

const NOT_FOUND: Route = { type: 'not-found' };

function guideRoute(id: string): Route {
	const page = getGuide(id);

	return page ? { type: 'guide', page } : NOT_FOUND;
}

function chartRoute(id: string, storyId?: string): Route {
	const page = getChart(id);

	if (!page) return NOT_FOUND;

	if (storyId === undefined) return { type: 'chart', page };

	const found = findStory(page, storyId);

	return found ? { type: 'playground', page, ...found } : NOT_FOUND;
}

/** `/charts` → home, `/charts/<chart>[/<story>]` → docs or playground, `/charts/guides/<guide>` → guide */
export function resolveRoute(pathname: string): Route {
	const segments = pathSegments(pathname, BASE_PATH);

	if (!segments || segments.length > 2) return NOT_FOUND;

	const [first, second] = segments;

	if (first === undefined) return { type: 'home' };

	return first === GUIDES ? guideRoute(second ?? '') : chartRoute(first, second);
}
