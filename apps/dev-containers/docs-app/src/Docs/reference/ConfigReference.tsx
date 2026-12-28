import { DataTable, Inline } from '@osw/docs';
import { Code } from '@osw/react';
import { configObjectId, valueTypeId } from '../../model/ids';
import type { ConfigObject } from '../../model/types';
import { model } from '../model';

const headingClass = 'scroll-mt-20 text-lg font-semibold tracking-tight';

function ObjectSection({ object }: { object: ConfigObject }) {
	const id = configObjectId(object.path);

	return (
		<section aria-labelledby={id} className="mt-10">
			<h2 id={id} className={headingClass}>{object.path ? <Code code={object.path} /> : 'Top level'}</h2>
			{object.path && object.description && <p className="mt-3 text-[15px] leading-relaxed text-neutral-660"><Inline text={object.description} /></p>}
			<DataTable
				className="mt-4"
				header={['Key', 'Type', 'Meaning']}
				rows={object.fields.map(({ key, type, required, description }) => [
					<div key="key" className="flex flex-col items-start gap-1">
						<Code code={key} />
						{required && <span className="text-xs font-medium text-primary-710">required</span>}
					</div>,
					<Inline key="type" text={type} />,
					<Inline key="meaning" text={description} />,
				])}
			/>
		</section>
	);
}

/** The kinds of values that the tables link to */
function ValueTypes() {
	return (
		<section aria-labelledby="value-types" className="mt-10">
			<h2 id="value-types" className={headingClass}>Value types</h2>
			<dl className="mt-4 space-y-4 text-[15px] text-neutral-660">
				{model.config.valueTypes.map(({ name, description, pattern }) => (
					<div key={name} id={valueTypeId(name)} className="scroll-mt-20">
						<dt className="font-semibold text-neutral-900">{name}</dt>
						<dd className="mt-1 leading-relaxed"><Inline text={description} /></dd>
						<dd className="mt-1 text-[13px] break-all"><Code code={pattern} /></dd>
					</div>
				))}
			</dl>
		</section>
	);
}

/** Every key of `dev-containers.json`, from its JSON schema */
export function ConfigReference() {
	return (
		<>
			{model.config.objects.map((object) => <ObjectSection key={object.path} object={object} />)}
			<ValueTypes />
		</>
	);
}
