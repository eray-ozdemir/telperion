import type { ColorScheme } from '@telperion/palette/palette-config';
import { ThemePalette } from '@telperion/palette/theme-palette';

interface ShadeScaleProps {
	name: string;
	palette: ThemePalette;
	scheme: ColorScheme;
	selected: string;
	onSelect: (token: string) => void;
}

/** The shades on screen; the mixin writes every tenth one, 10 to 990 */
export const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

/** One colour's shades, each with its number and contrast ratio in the automatic text colour */
export function ShadeScale({ name, palette, scheme, selected, onSelect }: ShadeScaleProps) {
	return (
		<div role="group" aria-label={`Shades of ${name}`}>
			<p className="mb-1.5 font-mono text-xs font-semibold" style={{ color: palette.color('black', scheme) }}>{name}</p>
			<div className="grid min-w-[40rem] grid-cols-11 gap-1">
				{SHADES.map((shade) => {
					const token = `${name}-${shade}`;
					const background = palette.color(token, scheme);
					const color = palette.readable(background);

					return (
						<button
							key={shade}
							type="button"
							aria-pressed={token === selected}
							aria-label={token}
							onClick={() => onSelect(token)}
							style={{ background, color, outlineColor: palette.color('black', scheme) }}
							className="rounded-md px-1 py-2 text-center font-mono text-[11px] leading-tight outline-offset-2 focus-visible:outline-2 aria-pressed:outline-2"
						>
							<span className="block font-semibold">{shade}</span>
							<span className="block">{palette.contrast(ThemePalette.AUTO, token, scheme).toFixed(1)}</span>
						</button>
					);
				})}
			</div>
		</div>
	);
}
