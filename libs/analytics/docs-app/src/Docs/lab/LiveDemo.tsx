import { CodeBlock, Panel } from '@osw/docs';
import { LabClient, LabFrame, useLabLink } from '@osw/lab/page';
import { LAB_CHANNEL } from '../../lab-channel';

const code = `const provider = recordingProvider(); // requires: ['analytics']
const analytics = new Analytics({ purposes: granted$, pages: pages$, providers: [provider], page: memoryPage() });

analytics.run().subscribe();
analytics.track('plan_chosen', { plan: 'pro' });`;

/**
 * The library's real flow with a provider that only records: it runs in a lab frame on the remote's
 * own origin, sized to its content, under the code it runs. No analytics service is loaded.
 */
export function LiveDemo() {
	const lab = useLabLink((frame) => new LabClient(LAB_CHANNEL, frame));

	return (
		<div className="mt-6">
			<Panel id="demo-consent" icon="play_circle" title="What would be sent">
				<CodeBlock code={code} copyable={false} className="m-4" />
				<LabFrame link={lab} title="What would be sent: live demo" initialHeight={420} />
			</Panel>
		</div>
	);
}
