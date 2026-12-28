import { PaintletArgDefinition } from '../types';
import { assertIdent } from '../validate-ident';

/** A valid `<image>` that paints nothing. */
const TRANSPARENT_IMAGE = 'linear-gradient(#0000, #0000)';

/**
 * Builds the `@function --<name>(...) returns <image>` rule that wraps `paint(<name>, ...)`.
 *
 * With `forwardArgs: false` the function keeps its parameters (so calls stay
 * valid CSS) but emits a bare `paint(<name>)`. Use this where the browser does
 * not support `paint()` arguments; the worklet then reads its custom properties.
 */
export function createPaintFunctionRule(
  name: string,
  args: readonly PaintletArgDefinition[],
  { forwardArgs = true }: { forwardArgs?: boolean } = {}
): string {
  const paintArgs = forwardArgs ? args.map(arg => `, var(--${arg.name}, ${arg.default})`).join('') : '';

  return createImageFunctionRule(name, args, `paint(${name}${paintArgs})`);
}

/**
 * Builds the same `@function` as `createPaintFunctionRule`, returning a
 * transparent image: what `--<name>()` stands for until its worklet is loaded.
 * It keeps declarations that call the function valid meanwhile, so e.g. the
 * colour in `background: --tp-ripple(), black` shows from the start.
 */
export function createPlaceholderFunctionRule(name: string, args: readonly PaintletArgDefinition[]): string {
  return createImageFunctionRule(name, args, TRANSPARENT_IMAGE);
}

function createImageFunctionRule(name: string, args: readonly PaintletArgDefinition[], image: string): string {
  args.forEach(arg => assertIdent(arg.name, 'argument name'));

  const params = args.map(arg => `--${arg.name} type(${arg.syntax}): ${arg.default}`).join(', ');

  return `@function --${name}(${params}) returns <image> { result: ${image}; }`;
}
