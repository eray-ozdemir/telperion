import type { ReactNode } from 'react';
import { Code, DataTable, Inline } from '@osw/docs';
import type { ApiEntry } from '../model';

interface ApiTableProps {
	title: string;
	/** Heading of the first column, e.g. `Attribute` */
	label: string;
	entries: readonly ApiEntry[];
}

interface Column {
	header: string;
	field: keyof ApiEntry;
	cell: (entry: ApiEntry) => ReactNode;
}

const typeScript = (code?: string) => (code ? <Code code={code} language="ts" /> : '—');
const COLUMNS: Column[] = [
	{ header: 'Type', field: 'type', cell: ({ type, readonly }) => <>{typeScript(type)}{readonly && ' (read only)'}</> },
	{ header: 'Default', field: 'default', cell: (entry) => typeScript(entry.default) },
	{ header: 'Description', field: 'description', cell: ({ description = '—' }) => <Inline text={description.replace(/\s*\n\s*/g, ' ')} /> },
];

/** One group of an element's API; columns no entry fills are left out */
export function ApiTable({ title, label, entries }: ApiTableProps) {
	const columns = COLUMNS.filter(({ field }) => entries.some((entry) => entry[field] !== undefined));

	if (!entries.length) return null;

	return (
		<section className="mt-6">
			<h4 className="text-xs font-semibold tracking-wide text-neutral-550 uppercase">{title}</h4>
			<DataTable
				className="mt-3 [&_table]:min-w-2xl [&_td:first-child]:min-w-32"
				header={[label, ...columns.map(({ header }) => header)]}
				rows={entries.map((entry) => [<span className="whitespace-nowrap"><Code code={entry.name} /></span>, ...columns.map(({ cell }) => cell(entry))])}
			/>
		</section>
	);
}
