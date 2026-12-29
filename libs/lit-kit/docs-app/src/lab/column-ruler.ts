import { computed } from '@lit-labs/signals';
import { elementSize } from '@telperion/dom-utils/element/element-size';
import { ObserveController, SignalLitElement, signalProperty } from '@telperion/lit-kit';
import { css, html } from 'lit';

/** Shows how many columns of `step` pixels fit into it */
export class ColumnRuler extends SignalLitElement {
  static override styles = css`
    :host { display: block; overflow: hidden; }
    div { display: flex; height: 48px; }
    i { flex: none; box-sizing: border-box; border: 1px solid #6366f1; background: #e0e7ff; }
  `;

  /** An attribute and a property, held in a signal */
  @signalProperty({ type: Number }) step = 48;

  /** The element's own size while it is connected */
  readonly #size = new ObserveController(this, signal => elementSize(this, { signal }), { width: 0, height: 0 });

  /** Follows both */
  readonly #columns = computed(() => Math.floor(this.#size.get().width / this.step));

  protected override render() {
    const columns = Array.from({ length: this.#columns.get() });

    return html`
      <div>${columns.map(() => html`<i style="width: ${this.step}px"></i>`)}</div>
      <p>${columns.length} columns of ${this.step}px in ${Math.round(this.#size.get().width)}px</p>
    `;
  }
}
