import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatBytes } from '@telperion/js-utils/string/format-bytes';

import { MachineLoad } from '../core/api';

/** How busy a machine itself is, with everything that runs on it: its processors and its memory. */
@Component({
  selector: 'app-machine-load',
  template: `
    <dl class="grid grid-cols-2 gap-4 text-sm" aria-label="Load of the machine">
      @for (part of parts(); track part.label) {
        <div>
          <dt class="text-xs text-neutral-600">{{ part.label }}</dt>
          <dd class="tabular-nums">
            {{ part.percent }}%
            <span class="text-xs text-neutral-600">{{ part.detail }}</span>
            <div class="mt-1 h-1 overflow-hidden rounded-sm bg-neutral-120" aria-hidden="true">
              <div class="h-full bg-secondary transition-[width] duration-500 motion-reduce:transition-none" [style.width.%]="part.percent"></div>
            </div>
          </dd>
        </div>
      }
    </dl>
  `,
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MachineLoadView {
  readonly load = input.required<MachineLoad>();

  protected readonly parts = computed(() => {
    const { cpu, memory } = this.load();

    return [
      { label: 'CPU', percent: cpu, detail: 'last minute' },
      { label: 'Memory', percent: Math.round((100 * memory.used) / memory.total), detail: `of ${formatBytes(memory.total, { locale: 'en', maximumFractionDigits: 0 })}` },
    ];
  });
}
