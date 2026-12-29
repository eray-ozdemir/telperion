import { LabHost } from '@osw/lab/frame';
import { LAB_CHANNEL } from '../demos/lab-channel';
import './demo-app';
import './lab.css';

/**
 * Runs inside the lab frame (`lab/index.html`), on the remote's own origin, embedded in a docs page:
 * the elements it defines and its copy of lit stay out of the shell. `<demo-app>` in the page's HTML is
 * the demo; this only tells the docs page how tall it is.
 */
new LabHost(LAB_CHANNEL);
