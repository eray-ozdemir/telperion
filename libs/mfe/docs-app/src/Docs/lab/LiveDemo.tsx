import { CodeBlock, Panel } from '@osw/docs';
import { LabClient, LabFrame, useLabLink } from '@osw/lab/page';
import { LAB_CHANNEL } from '../../lab-channel';

const code = `const state$ = selected$.pipe(
  switchMap(name => retry$.pipe(
    startWith(undefined),
    switchMap(() => mountMfe({ load: loaders[name], host, basePath: \`/\${name}\`, context })),
  )),
);`;

/**
 * A small shell with three remotes loaded by `import()`: it runs in a lab frame on this remote's
 * own origin, sized to its content, under the code it runs.
 */
export function LiveDemo() {
	const lab = useLabLink((frame) => new LabClient(LAB_CHANNEL, frame));

	return (
		<div className="mt-6">
			<Panel id="demo-shell" icon="play_circle" title="A shell and three remotes">
				<CodeBlock code={code} copyable={false} className="m-4" />
				<LabFrame link={lab} title="A shell and three remotes: live demo" initialHeight={420} />
			</Panel>
		</div>
	);
}
