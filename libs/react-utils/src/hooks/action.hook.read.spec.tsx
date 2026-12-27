import { act, cleanup, render } from '@testing-library/react';
import { StrictMode, useMemo } from 'react';
import { map, type Observable, startWith, Subject } from 'rxjs';

import { useAction } from './action.hook';

type Read = (team: string, context: { signal: AbortSignal }) => Observable<string[]>;

/** Reads on mount, on a new team and on every reload; the old list stays meanwhile */
function Members({ team, read, reload$ }: { team: string; read: Read; reload$: Observable<unknown> }) {
  const members = useAction(read, {
    strategy: 'switch',
    runs: useMemo(() => reload$.pipe(startWith(null), map(() => team)), [reload$, team]),
  });

  return (
    <>
      <p>{members.value?.join(', ') ?? 'Loading'}</p>
      {members.pending && <progress />}
      {members.error !== null && <p role="alert">{(members.error as Error).message}</p>}
    </>
  );
}

describe.each([
  { mode: 'plain', reactStrictMode: false },
  { mode: 'StrictMode', reactStrictMode: true },
])('useAction as a read ($mode)', ({ reactStrictMode }) => {
  const setup = () => {
    const reads: { team: string; signal: AbortSignal; answer: Subject<string[]> }[] = [];
    const reload$ = new Subject<void>();
    const read: Read = (team, { signal }) => {
      const answer = new Subject<string[]>();
      reads.push({ team, signal, answer });

      return answer;
    };
    const page = (team: string) => {
      const members = <Members team={team} read={read} reload$={reload$} />;

      return reactStrictMode ? <StrictMode>{members}</StrictMode> : members;
    };
    const { container, rerender, unmount } = render(page('red'));

    return {
      reads,
      unmount,
      html: () => container.innerHTML,
      show: (team: string) => rerender(page(team)),
      reload: () => act(() => reload$.next()),
      answer: (names: string[], { answer } = reads[reads.length - 1]) => act(() => {
        answer.next(names);
        answer.complete();
      }),
      fail: () => act(() => reads[reads.length - 1].answer.error(new Error('offline'))),
    };
  };

  afterEach(cleanup);

  it('reads on mount', () => {
    const { reads, html, answer } = setup();
    expect(html()).toBe('<p>Loading</p><progress></progress>');
    expect(reads.filter(({ signal }) => !signal.aborted).map(({ team }) => team)).toEqual(['red']);

    answer(['Ada']);
    expect(html()).toBe('<p>Ada</p>');
  });

  it('keeps the old value while it reads again', () => {
    const { html, answer, reload } = setup();
    answer(['Ada']);

    reload();
    expect(html()).toBe('<p>Ada</p><progress></progress>');

    answer(['Ada', 'Grace']);
    expect(html()).toBe('<p>Ada, Grace</p>');
  });

  it('keeps the old value when reading again fails, and recovers', () => {
    const { html, answer, reload, fail } = setup();
    answer(['Ada']);

    reload();
    fail();
    expect(html()).toBe('<p>Ada</p><p role="alert">offline</p>');

    reload();
    answer(['Grace']);
    expect(html()).toBe('<p>Grace</p>');
  });

  it('reads for a new input, and never shows the answer to the old one', () => {
    const { reads, html, answer, show } = setup();
    const red = reads[reads.length - 1];

    show('blue');
    expect(red.signal.aborted).toBe(true);

    answer(['Ada'], red);
    expect(html()).toBe('<p>Loading</p><progress></progress>');

    answer(['Grace']);
    expect(html()).toBe('<p>Grace</p>');
  });

  it('stops reading when the component unmounts', () => {
    const { reads, unmount } = setup();
    unmount();

    expect(reads.every(({ signal, answer }) => signal.aborted && !answer.observed)).toBe(true);
  });
});
