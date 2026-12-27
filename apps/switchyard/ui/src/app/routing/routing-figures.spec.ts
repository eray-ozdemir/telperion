import { describe, expect, it } from 'vitest';

import { RoutingFigures } from './routing-figures';

const row = { name: '', decisions: 1200, compared: 1000, agreed: 750, saved: -90, measured: 400, off: 0.183, within25: 260, within50: 360 };

describe('RoutingFigures', () => {
  it('says how the estimates did', () => {
    expect(RoutingFigures.of(row).map(figure => `${figure.value} (${figure.detail})`)).toEqual([
      '1,200 (1,000 with estimates)',
      '75% (as the rules)',
      '18% (median of 400 finished)',
      '65% (off by 25% at most; 90% by 50%)',
      '−1m 30s (all the other choices, as estimated)',
    ]);
  });

  it('says that nothing is known yet', () => {
    const none = { ...row, compared: 0, agreed: 0, saved: 0, measured: 0, off: undefined, within25: 0, within50: 0 };

    expect(RoutingFigures.of(none).map(figure => figure.value)).toEqual(['1,200', '–', '–', '–', '0s']);
  });

  it('says an estimate and what came of it', () => {
    const chosen = { name: 'laptop', estimate: 250, wait: 10, normal: 120, slowdown: 2, basis: 'history' };
    const item = { at: '', repo: '', workflow: '', jobs: [], needs: [], reason: '', chosen, state: 'success' as const };

    expect(RoutingFigures.estimate(chosen)).toBe('4m 10s: waits 10s, then 2m × 2');
    expect(RoutingFigures.estimate({ name: 'laptop' })).toBe('no estimate');
    expect(RoutingFigures.outcome({ ...item, actual: 300 })).toBe('took 5m');
    expect(RoutingFigures.outcome({ ...item, state: 'open' })).toBe('not finished yet');
  });
});
