import '@telperion/charts';
import { elementSize } from '@telperion/dom-utils/element/element-size';
import { combineLatest, filter, from, fromEvent, map, startWith } from 'rxjs';
import { isRenderMessage, stateMessage } from '../protocol/messages';
import { draw } from './draw';
import './preview.css';

/** The preview page: draws what the parent sends, and reports the content's height and any error back */

const content = document.getElementById('content') as HTMLElement;
const errors$ = fromEvent<MessageEvent>(window, 'message').pipe(
	filter(({ source }) => source === window.parent),
	map(({ data }) => data as unknown),
	filter(isRenderMessage),
	map((message) => draw(message, content)),
	startWith(undefined),
);

combineLatest([from(elementSize(content)), errors$]).subscribe(([{ height }, error]) => window.parent.postMessage(stateMessage(Math.ceil(height), error), '*'));
