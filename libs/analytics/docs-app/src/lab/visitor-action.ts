import type { AnalyticsPurpose } from '@telperion/analytics';

declare module '@telperion/analytics/core/events' {
	interface AnalyticsEvents {
		plan_chosen: { plan: 'free' | 'pro' };
	}
}

/** What the visitor of the demo app does; `label` is how the log names it */
export type VisitorAction = { readonly label: string } & (
	| { readonly type: 'consent'; readonly purpose: AnalyticsPurpose; readonly on: boolean }
	| { readonly type: 'page'; readonly pattern: string }
	| { readonly type: 'event'; readonly plan: 'free' | 'pro' }
	| { readonly type: 'reload' }
);
