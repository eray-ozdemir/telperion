import { useId } from 'react';
import { isHex, type ColorDraft } from './state';

interface ColorFieldProps {
	name: string;
	draft: ColorDraft;
	/** The valid colour as `#rrggbb`, the only form the native picker takes */
	color: string;
	onChange: (text: string) => void;
}

/** One colour of the config: the native picker and a hex field; the palette keeps the last valid colour */
export function ColorField({ name, draft, color, onChange }: ColorFieldProps) {
	const id = useId();
	const invalid = !isHex(draft.text);

	return (
		<div className="grid content-start gap-1.5">
			<label htmlFor={id} className="font-mono text-xs font-semibold text-neutral-900">{name}</label>
			<div className="flex items-center gap-2">
				<input
					type="color"
					aria-label={`Pick ${name}`}
					value={color}
					onChange={(event) => onChange(event.target.value)}
					className="size-8 shrink-0 cursor-pointer rounded-md border border-neutral-40 bg-white p-0.5"
				/>
				<input
					id={id}
					type="text"
					value={draft.text}
					spellCheck={false}
					aria-invalid={invalid}
					onChange={(event) => onChange(event.target.value)}
					className="w-full min-w-0 rounded-md border border-neutral-40 bg-white px-2 py-1.5 font-mono text-xs text-neutral-900 focus:border-secondary-240 focus:outline-none aria-invalid:border-danger-500"
				/>
			</div>
			{invalid && <p className="text-xs text-danger-660">Not a hex colour, e.g. #1f5aa6</p>}
		</div>
	);
}
