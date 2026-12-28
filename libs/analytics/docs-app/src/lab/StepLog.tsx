import type { RecordedCall } from '@telperion/analytics/testing';
import type { LabStep } from './consent-lab';

/** A recorded call as the code that would make it, e.g. `purposes({"analytics":true})` */
const callOf = ({ type, ...data }: RecordedCall) => ({
	type,
	args: Object.values(data)
		.map((value) => JSON.stringify(value, null, 1).replace(/\n\s*/g, ' '))
		.join(', '),
});

/** What happened, newest first, each with the calls the provider received for it */
export function StepLog({ steps }: { steps: readonly LabStep[] }) {
	return (
		<section className="lab-card" aria-label="Provider log">
			<h3>The provider received</h3>
			<ol className="lab-log" reversed>
				{steps
					.map(({ label, received }, index) => (
						<li key={index}>
							<p className="lab-action">{label}</p>
							{received.map(callOf).map(({ type, args }, call) => (
								<code key={call} className={`lab-call lab-call-${type}`}>
									{type}({args})
								</code>
							))}
							{!received.length && <p className="lab-muted">Nothing.</p>}
						</li>
					))
					.reverse()}
			</ol>
		</section>
	);
}
