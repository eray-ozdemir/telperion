import { NotFound } from '@osw/docs';
import { homePath } from '../routing';

export function NotFoundPage() {
	return (
		<main className="px-4">
			<NotFound title="No such chart or guide" backHref={homePath()} backLabel="Back to charts" className="py-24" />
		</main>
	);
}
