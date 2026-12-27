import { useState } from 'react';
import { useAction } from '@telperion/react-utils/hooks/action.hook';
import { map, timer } from 'rxjs';

/** `useAction` ignores the presses during a run and keeps how the last run ended */
export function ActionDemo() {
	const [presses, setPresses] = useState(0);
	const [requests, setRequests] = useState(0);
	const [offline, setOffline] = useState(false);
	const saving = useAction(() => {
		setRequests((value) => value + 1);

		return timer(1500).pipe(map(() => {
			if (offline) throw new Error('The server did not answer');

			return new Date().toLocaleTimeString();
		}));
	});

	return (
		<section className="lab-card">
			<div className="lab-row">
				<button
					type="button"
					className="lab-button"
					onClick={() => {
						setPresses((value) => value + 1);
						saving.run();
					}}
				>
					{saving.pending ? 'Saving…' : 'Save'}
				</button>
				<button type="button" className="lab-button lab-button-quiet" onClick={saving.cancel}>
					Cancel
				</button>
				<label>
					<input type="checkbox" checked={offline} onChange={(event) => setOffline(event.target.checked)} /> Fail
				</label>
			</div>
			<dl className="lab-facts">
				<dt>presses</dt>
				<dd>{presses}</dd>
				<dt>requests</dt>
				<dd>{requests}</dd>
				<dt>value</dt>
				<dd>{saving.value ?? 'not saved yet'}</dd>
			</dl>
			{saving.error !== null && <p role="alert" className="lab-error">{(saving.error as Error).message}</p>}
		</section>
	);
}
