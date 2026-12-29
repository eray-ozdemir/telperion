import type { DemoCopy } from '../demo-copy';

export const VIEW_TRANSITION_COPY: DemoCopy = {
	title: 'Sorting with a view transition',
	code: `readonly order = signal<'title' | 'price'>('title');
readonly animatedOrder = viewTransitionSignal(this.order);

<button (click)="animatedOrder.set(other())">Sort by {{ other() }}</button>
<button (click)="order.set(other())">Without a transition</button>

@for (book of sorted(); track book.id) {
  <li [style.view-transition-name]="'book-' + book.id">…</li>
}`,
};
