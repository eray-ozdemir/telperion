/// <reference types='vitest' />
import angular from '@analogjs/vite-plugin-angular';
import { defineConfig } from 'vite';
import * as path from 'node:path';
import { nxViteTsPaths } from '@nx/vite/plugins/nx-tsconfig-paths.plugin';

const __dirname = import.meta.dirname;

/**
 * Specs that need a real browser (`*.browser.spec.ts`): modal dialogs and their animations, which jsdom does not have.
 *
 * Runs in Chromium; `nx run ng-pack:test/browser/webkit` runs the same specs in WebKit.
 */
export default defineConfig(() => ({
  root: __dirname,
  cacheDir: '../../node_modules/.vite/libs/ng-pack-browser',
  plugins: [angular({ tsconfig: path.join(__dirname, 'tsconfig.spec.json') }), nxViteTsPaths()],
  // Found up front, so Vite does not reload the page in the middle of a first run
  optimizeDeps: { include: ['@angular/compiler', '@angular/core/testing', '@angular/platform-browser/testing', '@angular/core/rxjs-interop', '@angular/common/http', 'rxjs', 'lit', 'lit/decorators.js'] },
  test: {
    watch: false,
    globals: true,
    browser: {
      enabled: true,
      name: 'chromium',
      provider: 'playwright',
      headless: process.env['HEADLESS'] !== 'false',
      screenshotFailures: false,
      // This repo's dev-port block (AGENTS.md), not Vite's default 5173
      api: 10573,
    },
    include: ['*/src/**/*.browser.spec.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', '.tmp/**'],
    setupFiles: ['test-setup.browser.ts'],
    reporters: ['default'],
  },
}));
