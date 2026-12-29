// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { interceptLinks } from '@osw/core';

let stop: () => void;
const click = (href: string) => {
	document.body.innerHTML = `<a href="${href}">link</a>`;

	return !document.querySelector('a')?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
};
const path = () => window.location.pathname + window.location.search + window.location.hash;

beforeEach(() => {
	// As in the shell's index.html: a bare `#section` would resolve to the home page
	document.head.innerHTML = '<base href="/" />';
	window.history.replaceState(null, '', '/nest-pack/guides/jwt-auth?x=1');
	stop = interceptLinks();
});

afterEach(() => {
	stop();
	document.head.innerHTML = '';
});

describe('interceptLinks', () => {
	it('keeps a #section link on the current page', () => {
		expect(click('#options')).toBe(true);
		expect(path()).toBe('/nest-pack/guides/jwt-auth?x=1#options');
	});

	it('follows a full link to a section of the current page', () => {
		click('/nest-pack/guides/jwt-auth?x=1#options');
		expect(path()).toBe('/nest-pack/guides/jwt-auth?x=1#options');
	});

	it('navigates to a section of another page', () => {
		click('/nest-pack/guides/dtos#the-page-query');
		expect(path()).toBe('/nest-pack/guides/dtos#the-page-query');
	});

	it('leaves other origins to the browser', () => {
		// jsdom does not implement leaving the page, so the click is cancelled after the interceptor saw it
		const prevented: boolean[] = [];
		const cancel = (event: Event) => {
			prevented.push(event.defaultPrevented);
			event.preventDefault();
		};

		window.addEventListener('click', cancel, { once: true });
		click('https://example.com/#x');
		expect(prevented).toEqual([false]);
	});
});
