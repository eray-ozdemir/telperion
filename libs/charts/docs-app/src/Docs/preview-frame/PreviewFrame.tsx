import { Icon } from '@osw/react';
import type { ColorScheme, PreviewSource } from '../../protocol/messages';
import { usePreviewFrame } from './use-preview-frame';

interface PreviewFrameProps {
	title: string;
	/** Memoize it: a new object draws again */
	source: PreviewSource;
	scheme?: ColorScheme;
	/** Fixed height, for a picture without a tooltip (gallery tiles); without it the frame follows its content */
	height?: number;
	className?: string;
}

/** Keeps the frame from jumping while an example is edited, and small charts from looking lost */
const MIN_HEIGHT = 120;

/** Charts drawn in the isolated preview page, sized to their content */
export function PreviewFrame({ title, source, scheme = 'light', height, className = '' }: PreviewFrameProps) {
	const { frame, src, state } = usePreviewFrame(source, scheme, height !== undefined);

	return (
		<div className={`relative ${className}`}>
			<iframe
				ref={frame}
				src={src}
				title={title}
				loading="lazy"
				className="block w-full border-0"
				style={{ height: height ?? Math.max(MIN_HEIGHT, state?.height ?? 0), colorScheme: scheme }}
			/>
			{state?.error && (
				<p role="alert" className="absolute inset-x-3 bottom-3 flex items-start gap-2 rounded-lg border border-danger-150 bg-danger-30 p-3 text-xs text-danger-760">
					<Icon name="error" size={16} className="shrink-0" />
					{state.error}
				</p>
			)}
		</div>
	);
}
