/**
 * The preview page is copied next to this remote's chunks (`preview/`), on the remote's own origin.
 * Inside the shell only the URL of the chunk this code runs in locates it, so webpack leaves
 * `import.meta.url` alone in this file (`keepRuntimeImportMeta` in webpack.config.ts).
 *
 * `still`: a picture nobody points at, so without the room kept free for the tooltip.
 */
export const previewUrl = (still: boolean): string => new URL(`preview/index.html${still ? '#still' : ''}`, import.meta.url).href;
