import { onNavigate } from '@osw/core';
import {
	connect, debounceTime, distinctUntilChanged, EMPTY, filter, fromEvent, map, merge, Observable, startWith, switchMap, takeUntil, tap,
} from 'rxjs';

/** How long the layout has to stay still before the page counts as rendered */
const SETTLED_MS = 1000;
/** Input that means the reader has taken over the scroll position */
const USER_INPUT = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
/** Emits the path now and on every navigation to another one; hash and query changes stay on the same page */
const pages$ = new Observable<void>((subscriber) => onNavigate(() => subscriber.next())).pipe(
	startWith(undefined),
	map(() => window.location.pathname),
	distinctUntilChanged(),
);
/** Emits when content is added to or removed from the page, or the page's height changes */
const layoutChanges$ = new Observable<void>((subscriber) => {
	const next = () => subscriber.next();
	const mutations = new MutationObserver(next);
	const sizes = new ResizeObserver(next);

	mutations.observe(document.body, { childList: true, subtree: true });
	sizes.observe(document.body);

	return () => {
		mutations.disconnect();
		sizes.disconnect();
	};
});
const userInput$ = merge(...USER_INPUT.map((type) => fromEvent(window, type, { capture: true, passive: true })));

function decoded(fragment: string): string {
	try {
		return decodeURIComponent(fragment);
	} catch {
		return fragment;
	}
}

/** The section the URL's hash points at, once it is on the page */
function currentSection(): HTMLElement | null {
	const fragment = window.location.hash.slice(1);

	return document.getElementById(fragment) ?? document.getElementById(decoded(fragment));
}

/** Keeps the URL's section at the top while the page renders, until the layout settles or the reader scrolls */
function followSection(): Observable<HTMLElement> {
	return layoutChanges$.pipe(
		startWith(undefined),
		map(currentSection),
		filter((section) => section !== null),
		tap((section) => section.scrollIntoView({ block: 'start', behavior: 'instant' })),
		connect((scrolls$) => scrolls$.pipe(takeUntil(merge(userInput$, scrolls$.pipe(debounceTime(SETTLED_MS)))))),
	);
}

/**
 * Opens a page at the section its URL points at (`page#section`), on the first load, on link clicks and
 * on back and forward. The browser does this only for content that is there when the URL changes: a
 * remote renders later, and a `pushState` navigation never scrolls. Code samples, diagrams and demo
 * frames then still change the height of what is above the section, so it is followed until they are done.
 *
 * Links and history entries within one page stay with the browser, which knows the content already.
 */
export function trackSectionScroll(): () => void {
	const subscription = pages$
		.pipe(switchMap(() => (window.location.hash.length > 1 ? followSection() : EMPTY)))
		.subscribe();

	return () => subscription.unsubscribe();
}
