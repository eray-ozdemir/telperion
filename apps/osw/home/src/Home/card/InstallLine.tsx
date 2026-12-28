import { installCommand, libraryKinds, type Library } from '../data';
import { CodeLine } from '../ui';

export function InstallLine({ library }: { library: Library }) {
	const { language, prompt } = libraryKinds[library.type].install;

	return <CodeLine code={installCommand(library)} language={language} prompt={prompt} className="relative z-10 bg-neutral-10" />;
}
