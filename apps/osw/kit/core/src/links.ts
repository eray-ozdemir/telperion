import { navigate } from './navigation';

const isPlainClick = (event: MouseEvent) =>
	event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

function findAnchor(event: MouseEvent): HTMLAnchorElement | undefined {
	// composedPath() also sees anchors rendered inside shadow roots
	return event.composedPath().find((node): node is HTMLAnchorElement => node instanceof HTMLAnchorElement);
}

/**
 * Where `anchor` leads. A bare `#section` means the current page: the browser resolves it against the
 * shell's `<base href="/">`, which makes it a link to the home page.
 */
function targetOf(anchor: HTMLAnchorElement): URL {
	const href = anchor.getAttribute('href') ?? '';

	return new URL(href.startsWith('#') ? href : anchor.href, window.location.href);
}

/** Whether a click on `anchor` stays on this site and in this tab */
function shouldIntercept(anchor: HTMLAnchorElement): boolean {
	if (!anchor.href || anchor.target || anchor.hasAttribute('download')) return false;

	if (anchor.hasAttribute('data-native-link')) return false;

	return targetOf(anchor).origin === window.location.origin;
}

/** Whether `url` is a section of the current page */
const isSection = (url: URL) =>
	Boolean(url.hash) && url.pathname === window.location.pathname && url.search === window.location.search;
/** Goes to `url`; a section of the current page is left to the browser, which scrolls to it, also when it is the current one */
const follow = (url: URL) => (isSection(url) ? window.location.assign(url) : navigate(url.href));

/**
 * Turns plain same-origin `<a href>` clicks anywhere under `root` into client-side navigations,
 * so remotes can render ordinary anchors whatever framework they use.
 *
 * Links to a section of the current page (`#section`) keep the browser's own scrolling.
 *
 * Skipped: modified clicks (new tab, …), `target`/`download` links, other origins, handlers that
 * already called `preventDefault()`, and `data-native-link` anchors.
 * Returns a function that removes the listener.
 */
export function interceptLinks(root: Document | HTMLElement = document): () => void {
	const onClick = (event: Event) => {
		const mouseEvent = event as MouseEvent;

		if (mouseEvent.defaultPrevented || !isPlainClick(mouseEvent)) return;

		const anchor = findAnchor(mouseEvent);

		if (!anchor || !shouldIntercept(anchor)) return;

		mouseEvent.preventDefault();
		follow(targetOf(anchor));
	};

	root.addEventListener('click', onClick);

	return () => root.removeEventListener('click', onClick);
}
