import type { AnalyticsPurpose, AnalyticsPurposes } from '@telperion/analytics';
import type { VisitorAction } from './visitor-action';

const PURPOSES: readonly AnalyticsPurpose[] = ['analytics', 'ads', 'functional'];
const ACTION_GROUPS: readonly { title: string; actions: readonly { text: string; action: VisitorAction }[] }[] = [
	{
		title: 'Pages',
		actions: [
			{ text: '/pricing', action: { type: 'page', pattern: '/pricing', label: 'Visits /pricing' } },
			{ text: '/drops/42?key=s3cret', action: { type: 'page', pattern: '/drops/:id', label: 'Visits /drops/42?key=s3cret' } },
		],
	},
	{
		title: 'Events',
		actions: [
			{ text: 'Choose Free', action: { type: 'event', plan: 'free', label: 'Chooses the Free plan' } },
			{ text: 'Choose Pro', action: { type: 'event', plan: 'pro', label: 'Chooses the Pro plan' } },
		],
	},
	{
		title: 'Browser',
		actions: [{ text: 'Reload the page', action: { type: 'reload', label: 'Reloads the page' } }],
	},
];

interface VisitorControlsProps {
	granted: AnalyticsPurposes;
	act: (action: VisitorAction) => void;
}

/** What the visitor can do: answer the consent question, open pages, choose a plan, reload */
export function VisitorControls({ granted, act }: VisitorControlsProps) {
	return (
		<section className="lab-card" aria-label="Visitor">
			<fieldset className="lab-group">
				<legend>Consent</legend>
				{PURPOSES.map((purpose) => (
					<label key={purpose} className="lab-choice">
						<input
							type="checkbox"
							checked={granted[purpose] === true}
							onChange={({ target: { checked } }) =>
								act({ type: 'consent', purpose, on: checked, label: `${checked ? 'Grants' : 'Withdraws'} ${purpose}` })
							}
						/>
						{purpose}
					</label>
				))}
			</fieldset>
			{ACTION_GROUPS.map(({ title, actions }) => (
				<fieldset key={title} className="lab-group">
					<legend>{title}</legend>
					{actions.map(({ text, action }) => (
						<button key={text} type="button" className="lab-button" onClick={() => act(action)}>
							{text}
						</button>
					))}
				</fieldset>
			))}
		</section>
	);
}
