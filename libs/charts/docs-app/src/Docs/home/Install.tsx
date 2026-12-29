import { CodeBlock } from '@osw/docs';
import { INSTALL_COMMAND, model } from '../model';

const STEPS: { title: string; text: string; code: string; language: string }[] = [
	{ title: 'Install', text: 'With pnpm, npm or yarn.', code: INSTALL_COMMAND, language: 'sh' },
	{
		title: 'Import the charts you use',
		text: 'Each import defines its element. The package root defines them all.',
		code: `import '${model.packageName}/line';\nimport '${model.packageName}/meter';`,
		language: 'ts',
	},
	{
		title: 'Write HTML',
		text: 'In a page, or in the template of any framework.',
		code: `<tpc-meter value="72" max="100"\n  unit="gigabyte"\n  label="Storage used"></tpc-meter>`,
		language: 'html',
	},
];

export function Install() {
	return (
		<section aria-labelledby="install-title" className="border-y border-neutral-40 bg-neutral-10">
			<div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
				<h2 id="install-title" className="text-2xl font-semibold tracking-tight">Get started</h2>
				<ol className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
					{STEPS.map((step, index) => (
						<li key={step.title} className="flex min-w-0 flex-col rounded-xl border border-neutral-40 bg-white p-4">
							<h3 className="text-sm font-semibold">{index + 1}. {step.title}</h3>
							<p className="mt-1 mb-3 text-sm text-neutral-660">{step.text}</p>
							<CodeBlock code={step.code} language={step.language} className="mt-auto" />
						</li>
					))}
				</ol>
			</div>
		</section>
	);
}
