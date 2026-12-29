import { DataTable, Inline } from '@osw/docs';
import { Code } from '@osw/react';
import type { EnvVar } from '../../model/types';
import { model } from '../model';
import { Pill } from './Pill';

const nameCell = (envVar: EnvVar) => (
	<div key="name" id={envVar.name.toLowerCase()} className="flex scroll-mt-20 flex-col items-start gap-1">
		<Code code={envVar.name} />
		{envVar.required && <Pill tone="primary">required</Pill>}
		{envVar.fileVariant && <span className="text-xs text-neutral-550">or <Code code={`${envVar.name}_FILE`} /></span>}
	</div>
);
const meaningCell = (envVar: EnvVar) => <Inline key="meaning" text={envVar.description} />;

/** The server's variables: names and defaults from `cmd/switchyard` and the Dockerfile, meanings from the README */
export function ServerSettings() {
	return (
		<DataTable
			className="mt-6"
			header={['Variable', 'Default', 'Meaning']}
			rows={model.serverEnv.map((envVar) => [
				nameCell(envVar),
				envVar.default ? <Code key="default" code={envVar.default} /> : <span key="default" className="text-neutral-550">none</span>,
				meaningCell(envVar),
			])}
		/>
	);
}

/** The agent's variables, which have no defaults: names from `internal/agent`, meanings from the README */
export function AgentSettings() {
	return <DataTable className="mt-6" header={['Variable', 'Meaning']} rows={model.agentEnv.map((envVar) => [nameCell(envVar), meaningCell(envVar)])} />;
}
