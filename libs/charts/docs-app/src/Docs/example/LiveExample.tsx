import { useDeferredValue, useMemo, useState } from 'react';
import { PanelAction } from '@osw/docs';
import { CopyButton } from '@osw/react';
import type { ColorScheme, PreviewSource } from '../../protocol/messages';
import { PreviewFrame } from '../preview-frame';
import { SchemeSwitch } from './SchemeSwitch';

interface LiveExampleProps {
	/** Accessible name of the preview and the editor, e.g. `Columns example 1` */
	title: string;
	/** The markup it starts with */
	html: string;
	className?: string;
}

/** A running example with its markup below it: edit the markup and the chart follows */
export function LiveExample({ title, html, className = '' }: LiveExampleProps) {
	const [markup, setMarkup] = useState(html);
	const [scheme, setScheme] = useState<ColorScheme>('light');
	const drawn = useDeferredValue(markup);
	const source = useMemo<PreviewSource>(() => ({ type: 'html', html: drawn }), [drawn]);

	return (
		<div role="group" aria-label={title} className={`overflow-hidden rounded-xl border border-neutral-40 bg-white ${className}`}>
			<PreviewFrame title={`${title}: preview`} source={source} scheme={scheme} />
			<div className="flex flex-wrap items-center gap-2 border-y border-neutral-40 px-3 py-1.5">
				<span className="mr-auto text-xs font-medium text-neutral-550">Edit the HTML</span>
				<PanelAction icon="restart_alt" onClick={() => setMarkup(html)} disabled={markup === html}>
					Reset
				</PanelAction>
				<CopyButton text={markup} />
				<SchemeSwitch scheme={scheme} onChange={setScheme} />
			</div>
			<textarea
				aria-label={`${title}: HTML`}
				value={markup}
				rows={html.split('\n').length}
				spellCheck={false}
				autoCapitalize="off"
				autoCorrect="off"
				onChange={(event) => setMarkup(event.target.value)}
				className="block field-sizing-content w-full resize-y bg-neutral-10 px-4 py-3 font-mono text-[13px] leading-relaxed text-neutral-900 outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-secondary-550"
			/>
		</div>
	);
}
