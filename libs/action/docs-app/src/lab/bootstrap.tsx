import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LabHost } from '@osw/lab/frame';
import { LAB_CHANNEL } from '../lab-channel';
import { StrategyDemo } from './StrategyDemo';
import './lab.css';

/**
 * Runs inside the lab frame (`lab/index.html`), on the remote's own origin, embedded in a docs page.
 * It renders the demo, and tells the page how tall it is.
 */
new LabHost(LAB_CHANNEL);

createRoot(document.getElementById('root') as HTMLElement).render(
	<StrictMode>
		<StrategyDemo />
	</StrictMode>,
);
