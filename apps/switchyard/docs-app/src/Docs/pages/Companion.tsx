import { Icon } from '@osw/react';
import type { ReactNode } from 'react';

interface CompanionProps {
	href: string;
	name: string;
	children: ReactNode;
}

/** The project this one works with, linked to its own docs */
export function Companion({ href, name, children }: CompanionProps) {
	return (
		<a href={href} className="mt-8 flex items-center gap-4 rounded-xl border border-secondary-150 bg-secondary-70 p-4 transition-colors hover:border-secondary-240">
			<span className="min-w-0 flex-1">
				<span className="text-sm font-semibold text-neutral-900">Works with {name}</span>
				<span className="mt-1 block text-sm text-neutral-660">{children}</span>
			</span>
			<Icon name="arrow_forward" size={18} />
		</a>
	);
}
