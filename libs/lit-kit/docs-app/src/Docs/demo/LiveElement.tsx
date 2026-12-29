import { CodeBlock, Panel } from '@osw/docs';
import { LabClient, LabFrame, useLabLink } from '@osw/lab/page';
import { LAB_CHANNEL } from '../../demos/lab-channel';
import source from '../../lab/column-ruler.ts?source';

/**
 * A small element that uses the whole package, running in a lab frame on the remote's own origin, under
 * the code it runs (the file itself, imported as text).
 */
export function LiveElement() {
	const lab = useLabLink((frame) => new LabClient(LAB_CHANNEL, frame));

	return (
		<div className="mt-4">
			<Panel id="live-element" icon="play_circle" title="column-ruler.ts, running">
				<CodeBlock code={source.trim()} className="m-4" />
				<LabFrame link={lab} title="A live element: column-ruler" initialHeight={160} />
			</Panel>
		</div>
	);
}
