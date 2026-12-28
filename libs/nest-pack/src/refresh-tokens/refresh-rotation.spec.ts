import { type IssuedRefreshToken, RefreshRotation, type RefreshVerdict } from './refresh-rotation';

const MINUTE = 60_000;

describe('RefreshRotation', () => {
  const rotation = new RefreshRotation({ key: 'k'.repeat(32) });
  const renewed = (verdict: RefreshVerdict): IssuedRefreshToken => {
    expect(verdict.verdict).toBe('renewed');

    return verdict as IssuedRefreshToken & RefreshVerdict;
  };
  const use = ({ state }: IssuedRefreshToken, { token }: IssuedRefreshToken) => rotation.rotate('s1', state, token);

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('gives a new token for each use', () => {
    const first = rotation.issue('s1');
    const second = renewed(use(first, first));
    const third = renewed(use(second, second));

    expect(new Set([first, second, third].map(({ token }) => token)).size).toBe(3);
    expect(rotation.sessionOf(third.token)).toBe('s1');
  });

  it('gives the same successor to an old token within a minute', () => {
    const first = rotation.issue('s1');
    const second = renewed(use(first, first));

    vi.advanceTimersByTime(MINUTE);
    expect(renewed(use(second, first))).toMatchObject(second);
  });

  it('gives another successor later when the first one was never used, which then stops working', () => {
    const first = rotation.issue('s1');
    const lost = renewed(use(first, first));

    vi.advanceTimersByTime(MINUTE + 1);

    const again = renewed(use(lost, first));
    expect(again.token).not.toBe(lost.token);
    renewed(use(again, again));

    expect(use(again, lost)).toEqual({ verdict: 'refused' });
    vi.advanceTimersByTime(MINUTE + 1);
    expect(use(again, lost)).toEqual({ verdict: 'ended' });
  });

  it('refuses an old token whose successor was just used, and ends the session later', () => {
    const first = rotation.issue('s1');
    const second = renewed(use(first, first));
    const third = renewed(use(second, second));

    expect(use(third, first)).toEqual({ verdict: 'refused' });
    vi.advanceTimersByTime(MINUTE + 1);
    expect(use(third, first)).toEqual({ verdict: 'ended' });
  });

  it('ends nothing for a token it did not make, or one of another session', () => {
    const own = rotation.issue('s1');
    const other = rotation.issue('s2');
    const forged = new RefreshRotation({ key: 'x'.repeat(32) }).issue('s1');
    vi.advanceTimersByTime(MINUTE + 1);

    expect([other.token, forged.token, 'nonsense', ''].map(token => rotation.rotate('s1', own.state, token).verdict))
      .toEqual(['refused', 'refused', 'refused', 'refused']);
    expect([forged.token, 'nonsense', null].map(token => rotation.sessionOf(token))).toEqual([null, null, null]);
  });

  it('accepts tokens of an older key', () => {
    const before = rotation.issue('s1');
    const after = new RefreshRotation({ key: ['n'.repeat(32), 'k'.repeat(32)] });

    expect(after.rotate('s1', before.state, before.token).verdict).toBe('renewed');
  });
});
