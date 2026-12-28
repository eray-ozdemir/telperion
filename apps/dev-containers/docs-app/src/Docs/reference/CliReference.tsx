import { CodeLine } from '@osw/docs';
import { model } from '../model';

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Every command of the CLI, from its usage text */
export function CliReference() {
	return (
		<>
			{model.cli.map(({ name, synopsis, summary }) => (
				<section key={name} aria-labelledby={`command-${name}`} className="mt-10">
					<h2 id={`command-${name}`} className="scroll-mt-20 text-lg font-semibold tracking-tight">{name}</h2>
					<CodeLine code={`node .workspace/dev.mjs ${synopsis}`} language="sh" prompt="$" className="mt-3 max-w-xl bg-neutral-10" />
					<p className="mt-3 text-[15px] text-neutral-660">{capitalize(summary)}.</p>
				</section>
			))}
		</>
	);
}
