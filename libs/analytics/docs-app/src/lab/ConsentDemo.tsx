import type { AnalyticsPurposes } from '@telperion/analytics';
import { useConstant } from '@telperion/react-utils/hooks/constant.hook';
import { useObservable } from '@telperion/react-utils/hooks/observable.hook';
import { ConsentLab, type LabStep } from './consent-lab';
import { StepLog } from './StepLog';
import { VisitorControls } from './VisitorControls';

const NOTHING_GRANTED: AnalyticsPurposes = {};
const NO_STEPS: readonly LabStep[] = [];

/** The visitor's side of a demo app next to what its analytics provider received */
export function ConsentDemo() {
	const lab = useConstant(() => new ConsentLab());
	const granted = useObservable(lab.granted$, NOTHING_GRANTED);
	const steps = useObservable(lab.steps$, NO_STEPS);

	return (
		<div className="lab-grid">
			<VisitorControls granted={granted} act={lab.act} />
			<StepLog steps={steps} />
		</div>
	);
}
