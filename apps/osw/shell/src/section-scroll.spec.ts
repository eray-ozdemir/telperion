// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { navigate } from '@osw/core';
import { trackSectionScroll } from './section-scroll';

/** Reports a height change when the test asks for it */
class FakeResizeObserver {
	static report = () => {};
	readonly observe = vi.fn();
	readonly disconnect = vi.fn();

	constructor(callback: () => void) {
		FakeResizeObserver.report = callback;
	}
}

/** Ids of the elements scrolled to, in order */
let scrolledTo: string[];
let stop: () => void;
/** What a remote does some time after the navigation */
const render = async (html: string) => {
	document.body.innerHTML = html;
	// MutationObserver reports in a microtask
	await Promise.resolve();
};
const open = (url: string) => {
	window.history.replaceState(null, '', url);
	stop = trackSectionScroll();
};

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal('ResizeObserver', FakeResizeObserver);
	document.body.innerHTML = '';
	scrolledTo = [];
	Element.prototype.scrollIntoView = function (this: Element) {
		scrolledTo.push(this.id);
	};
});

afterEach(() => {
	stop();
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('trackSectionScroll', () => {
	it('scrolls to the section of the first page once the remote has rendered it', async () => {
		open('/lit-kit/guides/observing#live-element');
		await vi.advanceTimersByTimeAsync(5000);
		expect(scrolledTo).toEqual([]);

		await render('<h2 id="live-element"></h2>');
		expect(scrolledTo).toEqual(['live-element']);
	});

	it('scrolls to the section of a page opened by navigation', async () => {
		open('/lit-kit');
		await render('<h2 id="live-element"></h2>');
		expect(scrolledTo).toEqual([]);

		navigate('/lit-kit/guides/observing#live-element');
		expect(scrolledTo).toEqual(['live-element']);
	});

	it('follows the section while the layout changes, until it settles', async () => {
		open('/a#one');
		await render('<h2 id="one"></h2>');
		await vi.advanceTimersByTimeAsync(900);
		FakeResizeObserver.report();
		await vi.advanceTimersByTimeAsync(900);
		FakeResizeObserver.report();
		expect(scrolledTo).toHaveLength(3);

		await vi.advanceTimersByTimeAsync(1000);
		FakeResizeObserver.report();
		expect(scrolledTo).toHaveLength(3);
	});

	it('leaves the scroll position to the reader once they scroll', async () => {
		open('/a#one');
		window.dispatchEvent(new Event('wheel'));
		await render('<h2 id="one"></h2>');

		expect(scrolledTo).toEqual([]);
	});

	it('stops following when another page opens', async () => {
		open('/a#one');
		navigate('/b');
		await render('<h2 id="one"></h2>');

		expect(scrolledTo).toEqual([]);
	});

	it('leaves links within a page to the browser', async () => {
		open('/a');
		await render('<h2 id="one"></h2>');
		navigate('/a#one');

		expect(scrolledTo).toEqual([]);
	});

	it('finds encoded ids, and survives a hash that is not valid encoding', async () => {
		open('/a#%C3%B6zet');
		await render('<h2 id="özet"></h2>');
		navigate('/b#100%');
		await render('<h2 id="100%"></h2>');

		expect(scrolledTo).toEqual(['özet', '100%']);
	});
});
