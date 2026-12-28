/**
 * @jest-environment jsdom
 */
import { firstValueFrom, take, toArray } from 'rxjs';
import { ReactiveWebStorage } from './reactive-web-storage';

/** A write of another tab whose `storage` event has not arrived here yet */
const savedElsewhere = (name: string) => localStorage.setItem('spec/user', JSON.stringify({ name }));
const settled = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('ReactiveStorage.get({ fresh: true })', () => {
	let storage: ReactiveWebStorage;

	beforeEach(async () => {
		localStorage.clear();
		storage = new ReactiveWebStorage(localStorage, 'spec');
		await storage.set('user', 'name', 'Ada');
	});

	afterEach(() => storage.destroy());

	it('starts from what is saved, before any event told of it', async () => {
		savedElsewhere('Grace');

		await expect(firstValueFrom(storage.get('user', 'name'))).resolves.toBe('Ada');
		await expect(firstValueFrom(storage.get('user', 'name', { fresh: true }))).resolves.toBe('Grace');
	});

	it('reads again for each subscription', async () => {
		const name$ = storage.get('user', 'name', { fresh: true });

		await expect(firstValueFrom(name$)).resolves.toBe('Ada');
		savedElsewhere('Grace');
		await expect(firstValueFrom(name$)).resolves.toBe('Grace');
	});

	it('tells the other subscribers what it read', async () => {
		const names = firstValueFrom(storage.get('user', 'name').pipe(take(2), toArray()));

		savedElsewhere('Grace');
		await firstValueFrom(storage.get('user', 'name', { fresh: true }));

		await expect(names).resolves.toEqual(['Ada', 'Grace']);
	});

	it('goes on with every change, and emits nothing twice', async () => {
		const names: unknown[] = [];
		const subscription = storage.get('user', 'name', { fresh: true }).subscribe((name) => names.push(name));

		await settled();
		await storage.set('user', 'name', 'Grace');
		await settled();
		subscription.unsubscribe();

		expect(names).toEqual(['Ada', 'Grace']);
	});

	it('gives undefined for a store that was removed elsewhere', async () => {
		localStorage.removeItem('spec/user');

		await expect(firstValueFrom(storage.get('user', 'name', { fresh: true }))).resolves.toBeUndefined();
	});
});
