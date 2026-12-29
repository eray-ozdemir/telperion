import { DataTable, Inline } from '@osw/docs';
import { Code } from '@osw/react';
import { model } from '../model';
import { Pill } from './Pill';

const nameId = (kind: string, name: string) => `${kind}-${name}`;

/** The inputs of `action.yml` */
export function InputsReference() {
	return (
		<DataTable
			className="mt-6"
			header={['Input', 'Default', 'Description']}
			rows={model.inputs.map((input) => [
				<div key="name" id={nameId('input', input.name)} className="flex scroll-mt-20 flex-col items-start gap-1">
					<Code code={input.name} />
					{input.required && <Pill tone="primary">required</Pill>}
					{input.deprecated && <Pill>deprecated</Pill>}
				</div>,
				input.default ? <Code key="default" code={input.default} /> : <span key="default" className="text-neutral-550">empty</span>,
				<Inline key="description" text={[input.description, input.deprecated].filter(Boolean).join(' ')} />,
			])}
		/>
	);
}

/** The outputs of `action.yml` */
export function OutputsReference() {
	return (
		<DataTable
			className="mt-6"
			header={['Output', 'Description']}
			rows={model.outputs.map((output) => [
				<div key="name" id={nameId('output', output.name)} className="scroll-mt-20"><Code code={output.name} /></div>,
				<Inline key="description" text={output.description} />,
			])}
		/>
	);
}
