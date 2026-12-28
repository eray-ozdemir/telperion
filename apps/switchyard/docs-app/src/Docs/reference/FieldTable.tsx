import { DataTable, Inline } from '@osw/docs';
import { Code } from '@osw/react';
import type { Field } from '../../model/types';
import { model } from '../model';

/** Keys of a YAML file or a JSON body, by full path */
export function FieldTable({ fields, className }: { fields: Field[]; className?: string }) {
	return (
		<DataTable
			className={className}
			header={['Key', 'Type', 'Meaning']}
			rows={fields.map(({ paths, type, description }) => [
				<div key="key" className="flex flex-col items-start gap-1">
					{paths.map((path) => <Code key={path} code={path} />)}
				</div>,
				type,
				<Inline key="meaning" text={description} />,
			])}
		/>
	);
}

/** `switchyard.yaml`: keys from `internal/config`, meanings from the README */
export const ConfigFile = () => <FieldTable fields={model.configFile} className="mt-6" />;

/** The file `SWITCHYARD_GROUPS` names: keys from `internal/agent`, meanings from the README */
export const GroupsFile = () => <FieldTable fields={model.groupsFile} className="mt-6" />;
