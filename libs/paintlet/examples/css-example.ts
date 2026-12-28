import type { Meta, StoryObj } from '@storybook/web-components';
import { html, type TemplateResult } from 'lit';

/** A story that is plain markup and one stylesheet, to copy as it is. */
export interface CssExample {
  description: string;
  css: string;
  markup: TemplateResult;
}

/**
 * The example as a story of `meta`. The stylesheet is its only control: the
 * controls of the paintlet's properties would not reach into it.
 */
export function cssExampleStory<Args extends { css: string }>(meta: Meta<Args>, { description, css, markup }: CssExample): StoryObj<Args> {
  const hidden = Object.keys(meta.argTypes ?? {})
    .filter((name) => name !== 'css')
    .map((name) => [name, { table: { disable: true } }]);

  return {
    args: { css } as Partial<Args>,
    argTypes: { ...Object.fromEntries(hidden), css: { control: 'text', description: 'The whole stylesheet of the example' } },
    render: (args) => html`<style>${args.css}</style>${markup}`,
    parameters: { docs: { description: { story: description } } },
  } as StoryObj<Args>;
}
