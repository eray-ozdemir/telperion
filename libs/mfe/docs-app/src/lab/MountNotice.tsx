import type { MfeState } from '@telperion/mfe';

interface MountNoticeProps {
	state: MfeState;
	retry: () => void;
}

/** What the shell shows while a remote is not up */
export function MountNotice({ state, retry }: MountNoticeProps) {
	switch (state.status) {
		case 'loading':
			return (
				<p role="status" className="lab-muted">
					Loading…
				</p>
			);
		case 'error':
			return (
				<div role="alert" className="lab-notice">
					<p className="lab-error">{String(state.error)}</p>
					<button type="button" className="lab-button" onClick={retry}>
						Try again
					</button>
				</div>
			);
		case 'ready':
			return null;
	}
}
