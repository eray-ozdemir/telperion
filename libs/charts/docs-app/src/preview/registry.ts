import { createStoryRegistry, modulesOf } from '@osw/stories/core';

/** Every `*.stories.ts` of the library, with the element definitions they import */
const context = import.meta.webpackContext('../../../src', {
	recursive: true,
	regExp: /\.stories\.ts$/,
	mode: 'sync',
});

export const registry = createStoryRegistry(modulesOf(context));
