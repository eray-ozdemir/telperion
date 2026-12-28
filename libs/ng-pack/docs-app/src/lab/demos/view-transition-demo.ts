import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { MoneyPipe } from '@telperion/ng-pack/common';
import { viewTransitionSignal } from '@telperion/ng-pack/view-transition';

interface PricedBook {
	readonly id: number;
	readonly title: string;
	/** In cents */
	readonly price: number;
}

type Order = 'title' | 'price';

/** One order of a shelf, written with and without a view transition: the books move, or jump */
@Component({
	selector: 'lab-view-transition-demo',
	imports: [MoneyPipe],
	template: `
		<div class="lab-form">
			<div class="lab-row">
				<button type="button" class="lab-button" (click)="animatedOrder.set(other())">Sort by {{ other() }}</button>
				<button type="button" class="lab-button lab-button-quiet" (click)="order.set(other())">Without a transition</button>
			</div>
			<ul class="lab-books">
				@for (book of sorted(); track book.id) {
					<li class="lab-card" [style.view-transition-name]="'book-' + book.id">
						<strong>{{ book.title }}</strong>
						<span class="lab-muted">{{ book.price | money: 'EUR' }}</span>
					</li>
				}
			</ul>
		</div>
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ViewTransitionDemo {
	private static readonly books: readonly PricedBook[] = [
		{ id: 1, title: 'Dune', price: 1890 },
		{ id: 2, title: 'Emma', price: 790 },
		{ id: 3, title: 'Frankenstein', price: 1250 },
		{ id: 4, title: 'Middlemarch', price: 990 },
		{ id: 5, title: 'Persuasion', price: 650 },
		{ id: 6, title: 'Ulysses', price: 1490 },
	];

	private static readonly comparators: Record<Order, (a: PricedBook, b: PricedBook) => number> = {
		title: (a, b) => a.title.localeCompare(b.title),
		price: (a, b) => a.price - b.price,
	};

	private static readonly next: Record<Order, Order> = { title: 'price', price: 'title' };

	protected readonly order = signal<Order>('title');
	protected readonly animatedOrder = viewTransitionSignal(this.order);
	protected readonly other = computed(() => ViewTransitionDemo.next[this.order()]);
	protected readonly sorted = computed(() => [...ViewTransitionDemo.books].sort(ViewTransitionDemo.comparators[this.order()]));
}
