import type { CSSProperties } from 'react';

/**
 * Inline paintlet styles for the home page, so the page itself runs on the library.
 * Each sits on top of a Tailwind gradient fallback: browsers that cannot parse
 * `--tp-*()` drop the declaration and keep the fallback.
 */

/** Drifting mesh gradient in the osw brand colors; `hero-mesh-drift` is in docs.css */
export const heroVisualStyle = {
	backgroundImage: '--tp-mesh-gradient()',
	animation: 'hero-mesh-drift 30s linear infinite',
	'--tp-mesh-gradient-colors': '#6366f1, #8b5cf6, #14b8a6, #8b5cf6, #f59e0b, #6366f1, #14b8a6, #6366f1, #8b5cf6',
	'--tp-mesh-gradient-columns': 3,
	'--tp-mesh-gradient-warp': 0.9,
} as CSSProperties;

/** Faint low-poly backdrop behind the hero */
export const heroBackdropStyle = {
	backgroundImage: '--tp-low-poly-mesh()',
	'--tp-low-poly-color-1': '#ffffff',
	'--tp-low-poly-color-2': '#e9e9f2',
	'--tp-low-poly-cell-size': 90,
	'--tp-low-poly-jitter': 0.45,
	'--tp-low-poly-seed': 7,
	'--tp-low-poly-stroke-width': 0,
} as CSSProperties;
