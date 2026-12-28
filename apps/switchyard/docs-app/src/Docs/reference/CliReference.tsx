import { CodeLine, Markdown } from '@osw/docs';
import { exampleId } from '../../model/ids';
import type { CliCommand, Program } from '../../model/types';
import { model } from '../model';

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function Command({ program, command }: { program: string; command: CliCommand }) {
	const line = `${program} ${command.synopsis}`.trim();
	const id = `command-${exampleId(line)}`;

	return (
		<section aria-labelledby={id} className="mt-8">
			<h3 id={id} className="scroll-mt-20 text-base font-semibold tracking-tight">{command.synopsis.split(' ')[0] || 'Without a command'}</h3>
			<CodeLine code={line} language="sh" prompt="$" className="mt-3 max-w-xl bg-neutral-10" />
			<p className="mt-3 text-[15px] text-neutral-660">{capitalize(command.summary)}.</p>
			{command.details && <Markdown source={command.details} />}
		</section>
	);
}

function ProgramSection({ program }: { program: Program }) {
	const id = `program-${program.name}`;

	return (
		<section aria-labelledby={id} className="mt-10">
			<h2 id={id} className="scroll-mt-20 font-mono text-lg font-semibold tracking-tight">{program.name}</h2>
			{program.commands.map((command) => <Command key={command.synopsis} program={program.name} command={command} />)}
		</section>
	);
}

/** Commands of both binaries: the usage text and each command's function in `cmd/` */
export function CliReference() {
	return <>{model.programs.map((program) => <ProgramSection key={program.name} program={program} />)}</>;
}
