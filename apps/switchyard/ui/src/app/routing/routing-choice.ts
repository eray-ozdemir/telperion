import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { RoutingChoice as Choice } from '../core/api';
import { RoutingFigures } from './routing-figures';

/** A place a job was or would have been sent to, and what was estimated for it. */
@Component({
  selector: 'app-routing-choice',
  template: `
    <p class="truncate" [title]="choice().name">
      <span class="text-xs text-neutral-600">{{ label() }}</span> {{ choice().name || 'nowhere' }}
    </p>
    <p class="text-xs text-neutral-600" [title]="basis()">{{ estimate() }}</p>
  `,
  host: { class: 'block min-w-0' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoutingChoice {
  readonly label = input.required<string>();
  readonly choice = input.required<Choice>();

  protected readonly estimate = computed(() => RoutingFigures.estimate(this.choice()));
  protected readonly basis = computed(() => (this.choice().estimate === undefined ? '' : RoutingFigures.basis(this.choice())));
}
