import { TestBed } from '@angular/core/testing';
import { actionSignal } from '@telperion/ng-pack/action-signal';
import { Subject } from 'rxjs';

import { type DialogSignal, dialogSignal } from './dialog-signal';

interface Member {
  id: string;
}

describe('dialogSignal', () => {
  const ada: Member = { id: 'ada' };
  const grace: Member = { id: 'grace' };

  /** A dialog on an action whose runs the spec ends itself, by input */
  function setup() {
    const runs = new Map<string, Subject<void>>();
    const answer = (id: string) => {
      runs.set(id, new Subject<void>());

      return runs.get(id)!;
    };

    return TestBed.runInInjectionContext(() => {
      const remove = actionSignal({ strategy: 'merge', request: (id: string) => answer(id) });

      return {
        remove,
        dialog: dialogSignal<Member>(remove),
        succeed: (id: string) => runs.get(id)!.complete(),
        fail: (id: string) => runs.get(id)!.error(new Error('No')),
      };
    });
  }

  it('holds the target from open to close', () => {
    const { dialog } = setup();
    expect(dialog()).toBeNull();

    dialog.open(ada);
    expect([dialog(), dialog.shown()]).toEqual([ada, ada]);

    dialog.open(grace);
    expect(dialog()).toBe(grace);

    dialog.close();
    dialog.close();
    expect([dialog(), dialog.shown()]).toEqual([null, null]);
  });

  it('closes after a success and stays open after a failure, also when trying again', () => {
    const { dialog, remove, succeed, fail } = setup();
    dialog.open(ada);

    remove.run('ada');
    fail('ada');
    expect(dialog()).toBe(ada);
    expect(remove.message()).toBe('No');

    remove.run('ada');
    succeed('ada');
    expect(dialog()).toBeNull();
  });

  it('forgets the last error when it opens', () => {
    const { dialog, remove, fail } = setup();
    dialog.open(ada);
    remove.run('ada');
    fail('ada');
    dialog.close();

    dialog.open(grace);

    expect(remove.message()).toBeNull();
  });

  it('is not closed by a run of an earlier target', () => {
    const { dialog, remove, succeed } = setup();
    dialog.open(ada);
    remove.run('ada');
    dialog.close();

    dialog.open(grace);
    remove.run('grace');
    succeed('ada');
    expect(dialog()).toBe(grace);

    succeed('grace');
    expect(dialog()).toBeNull();
  });

  it('needs no action and no target', () => {
    const dialog: DialogSignal = TestBed.runInInjectionContext(() => dialogSignal());

    dialog.open();
    expect(dialog()).not.toBeNull();

    dialog.close();
    expect(dialog()).toBeNull();
  });
});
