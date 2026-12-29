import { storyContext, type Args, type StoryDoc } from '@osw/stories';
import { render } from 'lit';
import { printNodes } from './print-html';

export interface StorySnippet {
	html: string;
	/** Assignments for the arrays of objects a story sets as properties; empty for most */
	js: string;
}

const isData = (value: unknown): value is object[] => Array.isArray(value) && value.some((item) => typeof item === 'object' && item !== null);
/** Arrays the template set as properties: no chart element is defined on this page, so they stay plain fields */
const arraysOf = (element: Element) => Object.entries(element).filter((entry): entry is [string, unknown[]] => Array.isArray(entry[1]));
/** A list of values as the `values` attribute writes it, `-` for a gap */
const attributeText = (values: readonly unknown[]) => values.map((value) => value ?? '-').join(' ');
const assignment = (name: string, items: readonly unknown[]) =>
	`chart.${name} = [\n${items.map((item) => `  ${JSON.stringify(item).replace(/"(\w+)":/g, ' $1: ').replace(/\}/g, ' }').replace(/,(?=\S)/g, ', ')},`).join('\n')}\n];`;

function scriptOf(element: Element): string[] {
	const data = arraysOf(element).filter(([, value]) => isData(value));

	return data.length ? [`const chart = document.querySelector('${element.localName}')!;`, ...data.map(([name, value]) => assignment(name, value))] : [];
}

/**
 * What a consumer writes for a story and its args. Decorators are left out on purpose: they wrap
 * the story for display.
 */
export function storySnippet(story: StoryDoc, args: Args): StorySnippet {
	const container = document.createElement('div');

	render(story.render(args, storyContext(story, args)), container);

	const elements = [...container.querySelectorAll('*')];

	elements.forEach((element) =>
		arraysOf(element)
			.filter(([, value]) => !isData(value))
			.forEach(([name, value]) => element.setAttribute(name, attributeText(value))),
	);

	return { html: printNodes(container), js: elements.flatMap(scriptOf).join('\n\n') };
}
