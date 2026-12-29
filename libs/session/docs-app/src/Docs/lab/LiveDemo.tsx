import { CodeBlock, Panel } from '@osw/docs';
import { LabClient, LabFrame, useLabLink } from '@osw/lab/page';
import { LAB_CHANNEL } from '../../lab-channel';

/** The gist of what the lab frame runs */
const code = `const session = createSession({
  source: storedSession<Grant>(new ReactiveWebLocalStorage('session-lab'), 'session'),
  identity: grant => grant.user,
  renew: grant => auth.renew(grant.refreshToken), // new data, null (refused) or an error (no answer)
});
const api = sessionFetch(session, { token: grant => grant.accessToken });

// Four requests at once: with an expired token, all of them get a 401
await Promise.all(['profile', 'orders', 'messages', 'invoices'].map(path => api(\`/\${path}\`)));`;

/**
 * Requests that share one renewal: a real session in a lab frame on the remote's own origin, whose
 * localStorage and Web Lock it uses, sized to its content, under the code it runs. `box-content`: the
 * frame's top border is not taken from the content's height.
 */
export function LiveDemo() {
	const lab = useLabLink((frame) => new LabClient(LAB_CHANNEL, frame));

	return (
		<div className="mt-6">
			<Panel id="demo-renewal" icon="play_circle" title="Four refused requests, one renewal">
				<CodeBlock code={code} copyable={false} className="m-4" />
				<LabFrame link={lab} title="Four refused requests, one renewal: live demo" initialHeight={345} className="box-content" />
			</Panel>
		</div>
	);
}
