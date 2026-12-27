import { formatDuration } from '@telperion/js-utils/time/format-duration';
import { seconds } from '@telperion/js-utils/time/seconds';

import { RoutingChoice, RoutingItem, RoutingRow } from '../core/api';
import { Figure, Figures } from '../use/figures';

/** How the estimated finish times did, in words. */
export class RoutingFigures {
  private static readonly BASES: Readonly<Record<string, string>> = {
    history: 'its earlier runs there',
    elsewhere: 'its earlier runs on other machines',
    similar: 'other jobs',
    default: 'a guess, as it never ran',
  };

  private static readonly STATES: Readonly<Record<string, string>> = { open: 'not finished yet', failed: 'did not succeed', success: '', '': 'no job seen yet' };

  static of(row: RoutingRow): Figure[] {
    return [
      { label: 'Decisions', value: Figures.count(row.decisions), detail: `${Figures.count(row.compared)} with estimates` },
      { label: 'Same choice', value: Figures.share(row.agreed, row.compared), detail: 'as the rules' },
      { label: 'Off by', value: RoutingFigures.off(row), detail: `median of ${Figures.count(row.measured)} finished` },
      { label: 'Close', value: Figures.share(row.within25, row.measured), detail: `off by 25% at most; ${Figures.share(row.within50, row.measured)} by 50%` },
      { label: 'Earlier by', value: RoutingFigures.duration(Math.abs(row.saved), row.saved), detail: 'all the other choices, as estimated' },
    ];
  }

  static off(row: RoutingRow): string {
    return Figures.share(row.off ?? 0, row.off === undefined ? 0 : 1);
  }

  /** "4m 10s: waits 10s, then 2m × 2", or that nothing is known. */
  static estimate(choice: RoutingChoice): string {
    return choice.estimate === undefined
      ? 'no estimate'
      : `${RoutingFigures.duration(choice.estimate)}: waits ${RoutingFigures.duration(choice.wait ?? 0)}, then ${RoutingFigures.duration(choice.normal ?? 0)} × ${choice.slowdown ?? 1}`;
  }

  /** What the normal duration in the estimate is from. */
  static basis(choice: RoutingChoice): string {
    return `Normal duration from ${RoutingFigures.BASES[choice.basis ?? ''] ?? 'an unknown source'}`;
  }

  /** What became of the jobs. */
  static outcome(item: RoutingItem): string {
    return item.actual === undefined ? RoutingFigures.STATES[item.state] : `took ${RoutingFigures.duration(item.actual)}`;
  }

  private static duration(length: number, sign = 1): string {
    return `${sign < 0 ? '−' : ''}${formatDuration(seconds(length))}`;
  }
}
