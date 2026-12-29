import { CodeBlock, Panel } from '@osw/docs';
import { LabClient, LabFrame, useLabLink } from '@osw/lab/page';
import { LAB_CHANNEL } from '../../lab-channel';

/** The gist of what the lab frame runs */
const code = `const calls = strategies.map(strategy =>
  action((id: number) => timer(1500).pipe(map(() => id)), { strategy }),
);

// One press calls all six
button.addEventListener('click', () => calls.forEach(({ call }) => call(nextId()).then(show, showDropped)));`;

/**
 * The strategies side by side: real actions in a lab frame on the remote's own origin, sized to its
 * content, under the code it runs. `box-content`: the frame's top border is not taken from the content's height.
 */
export function LiveDemo() {
	const lab = useLabLink((frame) => new LabClient(LAB_CHANNEL, frame));

	return (
		<div className="mt-6">
			<Panel id="demo-strategies" icon="play_circle" title="Press during a run">
				<CodeBlock code={code} copyable={false} className="m-4" />
				<LabFrame link={lab} title="Press during a run: live demo" initialHeight={504} className="box-content" />
			</Panel>
		</div>
	);
}
