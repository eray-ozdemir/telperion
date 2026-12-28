import type { PaletteConfig } from '@telperion/palette/palette-config';

/** The stylesheet that writes the playground's palette */
export function themeScss({ colors, black, white, dark }: PaletteConfig): string {
	const map = Object.entries(colors).map(([name, color]) => `  ${name}: ${color},`).join('\n');
	const options = dark ? `, $mode: runtime, $dark: ${dark}` : '';

	return `@use 'pkg:@telperion/palette/palette' as palette;

$colors: (
${map}
);
$black: ${black};
$white: ${white};

:root {
  color-scheme: light dark;

  @include palette.palette($colors, $black, $white${options});
}`;
}
