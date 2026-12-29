import { signal } from '@lit-labs/signals';
import { SignalLitElement } from '@telperion/lit-kit';
import { css, html } from 'lit';
import { ColumnRuler } from './column-ruler';

/** The value of the range input an `input` event comes from */
const valueOf = (event: Event) => (event.target as HTMLInputElement).valueAsNumber;

/** The controls around the live `<column-ruler>`: they only write its `step` property and its CSS width */
class DemoApp extends SignalLitElement {
	static override styles = css`
		form { display: flex; flex-wrap: wrap; gap: 8px 24px; margin-bottom: 14px; }
		label { display: flex; align-items: center; gap: 8px; font-size: 13px; }
		input { accent-color: #4f46e5; }
		output { min-width: 4ch; font: 12px ui-monospace, SFMono-Regular, Menlo, monospace; }
	`;

	readonly #step = signal(48);
	readonly #width = signal(100);

	protected override render() {
		return html`
			<form>
				<label>
					step
					<input type="range" min="16" max="120" .value=${String(this.#step.get())} @input=${(event: Event) => this.#step.set(valueOf(event))} />
					<output>${this.#step.get()}px</output>
				</label>
				<label>
					width
					<input type="range" min="20" max="100" .value=${String(this.#width.get())} @input=${(event: Event) => this.#width.set(valueOf(event))} />
					<output>${this.#width.get()}%</output>
				</label>
			</form>
			<column-ruler .step=${this.#step.get()} style="width: ${this.#width.get()}%"></column-ruler>
		`;
	}
}

customElements.define('column-ruler', ColumnRuler);
customElements.define('demo-app', DemoApp);
