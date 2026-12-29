/// <reference types='vitest' />
import { fileURLToPath } from 'node:url';
import { nxViteTsPaths } from '@nx/vite/plugins/nx-tsconfig-paths.plugin';
import { defineConfig } from 'vite';

export default defineConfig({
	root: fileURLToPath(new URL('.', import.meta.url)),
	cacheDir: '../../../../node_modules/.vite/apps/osw/kit/docs',
	plugins: [nxViteTsPaths()],
	esbuild: { jsx: 'automatic' },
	test: { watch: false, environment: 'node', include: ['src/**/*.spec.ts', 'src/**/*.spec.tsx'] },
});
