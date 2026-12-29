import { CodeBlock } from '@osw/docs';
import { model } from '../model';

/** `bootstrap/dev.mjs`, as it is in the repository */
export function BootstrapFile() {
	return <CodeBlock code={model.bootstrap} language="js" className="mt-6" />;
}
