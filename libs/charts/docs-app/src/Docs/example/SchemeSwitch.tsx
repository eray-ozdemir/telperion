import { Icon } from '@osw/react';
import type { ColorScheme } from '../../protocol/messages';

interface SchemeSwitchProps {
	scheme: ColorScheme;
	onChange: (scheme: ColorScheme) => void;
}

const SCHEMES: { scheme: ColorScheme; icon: string; label: string }[] = [
	{ scheme: 'light', icon: 'light_mode', label: 'Light' },
	{ scheme: 'dark', icon: 'dark_mode', label: 'Dark' },
];

/** Draws a preview in the light or the dark colour scheme */
export function SchemeSwitch({ scheme, onChange }: SchemeSwitchProps) {
	return (
		<div role="group" aria-label="Colour scheme" className="inline-flex rounded-lg border border-neutral-40 p-0.5">
			{SCHEMES.map((option) => (
				<button
					key={option.scheme}
					type="button"
					aria-pressed={option.scheme === scheme}
					onClick={() => onChange(option.scheme)}
					className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-660 transition-colors hover:text-neutral-900 aria-pressed:bg-secondary-70 aria-pressed:text-secondary-710"
				>
					<Icon name={option.icon} size={14} />
					{option.label}
				</button>
			))}
		</div>
	);
}
