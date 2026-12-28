// @vitest-environment node
import { formatDiagnostics, performCompilation, readConfiguration } from '@angular/compiler-cli';
import { resolve } from 'node:path';
import ts from 'typescript';

/** The type errors of a page's template under `strictTemplates`, which the other specs do not check */
function templateErrors(dialogs: string): string {
  const lib = resolve(import.meta.dirname, '../..');
  const page = resolve(import.meta.dirname, 'page.ts');
  const source = `
    import { Component } from '@angular/core';
    import { DialogDirective, dialogSignal } from './index';

    @Component({
      selector: 'app-page',
      imports: [DialogDirective],
      template: \`${dialogs}\`,
    })
    export class Page {
      readonly removing = dialogSignal<{ readonly name: string }>();
      readonly about = dialogSignal();
      readonly name = 'Ada';
    }
  `;
  const { options } = readConfiguration(resolve(lib, 'tsconfig.lib.json'), { noEmit: true });
  const host = ts.createIncrementalCompilerHost(options);
  const { fileExists, getSourceFile, readFile } = host;

  Object.assign(host, {
    fileExists: (path: string) => resolve(path) === page || fileExists(path),
    readFile: (path: string) => (resolve(path) === page ? source : readFile(path)),
    getSourceFile: (path: string, ...rest: [ts.ScriptTarget]) => (resolve(path) === page
      ? ts.createSourceFile(path, source, ...rest)
      : getSourceFile(path, ...rest)),
  });

  return formatDiagnostics(performCompilation({ rootNames: [page], options, host }).diagnostics);
}

describe('[tngDialog] under strictTemplates', () => {
  it('takes the state of a dialog about anything, or about nothing', () => {
    expect(templateErrors(`
      <dialog [tngDialog]="removing">
        @if (removing.shown(); as member) { <p>Remove {{ member.name }}?</p> }
      </dialog>
      <dialog [tngDialog]="about"></dialog>
    `)).toBe('');
  }, 60_000);

  it('takes nothing else', () => {
    expect(templateErrors('<dialog [tngDialog]="name"></dialog>')).toContain("Type 'string' is not assignable");
  }, 60_000);
});
