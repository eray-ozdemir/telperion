import { readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SITE_DESCRIPTION } from '../../../kit/docs/src/meta/page-title';
import { libraryDescription, sitemapFile, toPages } from './pages';

const remotes: { name: string }[] = JSON.parse(readFileSync(join(__dirname, '../../config/remotes.json'), 'utf8'));

describe('toPages', () => {
	it("gives a page without a description its library's", () => {
		const pages = toPages([{ path: '/a', title: 'A' }, { path: '/a/b', title: 'B', description: ' ' }], 'Library');

		expect(pages.map((page) => page.description)).toEqual(['Library', 'Library']);
	});

	it('puts a description on one line', () => {
		expect(toPages([{ path: '/a', title: 'A', description: 'one\n  two ' }], '')[0].description).toBe('one two');
	});

	it('keeps the first of two pages with the same path', () => {
		const pages = toPages([{ path: '/a', title: 'Entry' }, { path: '/b', title: 'B' }, { path: '/a', title: 'Category' }], '');

		expect(pages.map((page) => page.title).sort()).toEqual(['B', 'Entry']);
	});
});

describe('sitemapFile', () => {
	it.each(remotes.map(({ name }) => name))('finds the pages of %s', (name) => {
		expect(sitemapFile(name)).toMatch(/sitemap\.ts$/);
	});

	it.each([
		['js-utils', 'libs/js-utils/docs-app'],
		['beacon', 'apps/beacon/docs-app'],
		['runner-route', 'actions/runner-route/docs-app'],
		['home', 'apps/osw/home'],
	])('finds %s in %s', (name, root) => {
		expect(sitemapFile(name).split(sep).join('/')).toContain(`/${root}/sitemap.ts`);
	});

	it('names the places it looked in for a remote without a sitemap', () => {
		expect(() => sitemapFile('nothing')).toThrow('actions/nothing/docs-app');
	});
});

describe('libraryDescription', () => {
	it.each(remotes.map(({ name }) => name).filter((name) => name !== 'home'))('has the home catalog entry of %s', (name) => {
		expect(libraryDescription(name)).not.toBe(SITE_DESCRIPTION);
	});

	it('is the description of the site for home', () => {
		expect(libraryDescription('home')).toBe(SITE_DESCRIPTION);
	});
});
