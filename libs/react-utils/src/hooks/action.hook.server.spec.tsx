/**
 * @jest-environment node
 */
import { renderToString } from 'react-dom/server';
import { of } from 'rxjs';

import { useAction } from './action.hook';

describe('useAction on a server', () => {
  it('renders the idle state, starts nothing and warns about nothing', () => {
    const work = jest.fn(() => of('Ada'));
    const runs = of(undefined);
    const warnings = jest.spyOn(console, 'error');
    const Member = () => {
      const { pending, value = 'nobody', error } = useAction(work, { runs });

      return <p>{`${value} ${pending} ${error}`}</p>;
    };

    expect(renderToString(<Member />)).toBe('<p>nobody false null</p>');
    expect(work).not.toHaveBeenCalled();
    expect(warnings).not.toHaveBeenCalled();
  });
});
