import { useEffect, useRef, useState, type RefObject } from 'react';
import { isStateMessage, renderMessage, type ColorScheme, type PreviewSource, type StateMessage } from '../../protocol/messages';
import { previewUrl } from './preview-url';

interface PreviewFrameState {
	frame: RefObject<HTMLIFrameElement>;
	src: string;
	/** The preview's last report; `undefined` until it is ready */
	state?: StateMessage;
}

/** Drives a preview iframe: sends it what to draw once it is ready and on every change, and follows its state */
export function usePreviewFrame(source: PreviewSource, scheme: ColorScheme, still: boolean): PreviewFrameState {
	const frame = useRef<HTMLIFrameElement>(null);
	const [src] = useState(() => previewUrl(still));
	const [state, setState] = useState<StateMessage>();
	const ready = state !== undefined;

	useEffect(() => {
		const listener = ({ source: sender, data }: MessageEvent) => {
			if (sender === frame.current?.contentWindow && isStateMessage(data)) setState(data);
		};

		window.addEventListener('message', listener);

		return () => window.removeEventListener('message', listener);
	}, []);

	useEffect(() => {
		if (ready) frame.current?.contentWindow?.postMessage(renderMessage(source, scheme), new URL(src).origin);
	}, [ready, source, scheme, src]);

	return { frame, src, state };
}
