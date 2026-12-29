import { Analytics, type AnalyticsPurposes } from '@telperion/analytics';
import { memoryPage, recordingProvider, type RecordedCall, type RecordingProvider } from '@telperion/analytics/testing';
import { asyncScheduler, filter, ignoreElements, map, merge, observeOn, scan, shareReplay, startWith, Subject, switchMap, tap, type Observable } from 'rxjs';
import type { VisitorAction } from './visitor-action';

/** One thing that happened in the demo app, and the calls the provider received for it */
export interface LabStep {
	readonly label: string;
	readonly received: readonly RecordedCall[];
}

/**
 * The demo app: a visitor's actions drive a real `Analytics` with a recording provider and an
 * in-memory page, so nothing is loaded and nothing leaves the frame. Its streams live as long as the frame.
 */
export class ConsentLab {
	readonly #actions = new Subject<VisitorAction>();

	/** The app's stored answer: it survives a reload */
	readonly granted$: Observable<AnalyticsPurposes> = this.#actions.pipe(
		filter((action) => action.type === 'consent'),
		scan((granted, { purpose, on }): AnalyticsPurposes => ({ ...granted, [purpose]: on }), {}),
		startWith({}),
		shareReplay(1),
	);

	readonly #pages$ = this.#actions.pipe(
		filter((action) => action.type === 'page'),
		map(({ pattern }) => pattern),
		startWith('/'),
		shareReplay(1),
	);

	/** What happened since the page was last loaded, oldest first */
	readonly steps$: Observable<readonly LabStep[]> = this.#actions.pipe(
		filter((action) => action.type === 'reload'),
		startWith(null),
		switchMap(() => this.#visit()),
		shareReplay(1),
	);

	readonly act = (action: VisitorAction): void => this.#actions.next(action);

	/** The app from one page load to the next */
	#visit(): Observable<readonly LabStep[]> {
		const provider = recordingProvider();
		const analytics = new Analytics({ purposes: this.granted$, pages: this.#pages$, providers: [provider], page: memoryPage() });
		const tracked$ = this.#actions.pipe(
			filter((action) => action.type === 'event'),
			tap(({ plan }) => analytics.track('plan_chosen', { plan })),
			ignoreElements(),
		);
		const happened$ = merge(
			analytics.enabled.pipe(map(() => 'The app starts')),
			this.#actions.pipe(
				filter((action) => action.type !== 'reload'),
				map(({ label }) => label),
			),
		);

		return merge(
			analytics.run(),
			tracked$,
			happened$.pipe(
				// The provider hears an action in the same task: by the next one, its calls are recorded
				observeOn(asyncScheduler),
				scan((steps, label) => [...steps, ConsentLab.#step(label, steps, provider)], [] as readonly LabStep[]),
			),
		);
	}

	/** A step with the calls that no earlier step has */
	static #step(label: string, earlier: readonly LabStep[], { calls }: RecordingProvider): LabStep {
		return { label, received: calls.slice(earlier.flatMap(({ received }) => received).length) };
	}
}
