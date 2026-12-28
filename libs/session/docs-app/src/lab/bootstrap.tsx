import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LabHost } from '@osw/lab/frame';
import { LAB_CHANNEL } from '../lab-channel';
import { RenewalDemo } from './RenewalDemo';
import './lab.css';

/**
 * Runs inside the lab frame (`lab/index.html`), on the remote's own origin, embedded in a docs page:
 * the session's localStorage and Web Lock are the remote's, never the shell's. It renders the demo,
 * and tells the page how tall it is.
 */
new LabHost(LAB_CHANNEL);

createRoot(document.getElementById('root') as HTMLElement).render(
	<StrictMode>
		<RenewalDemo />
	</StrictMode>,
);
