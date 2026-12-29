import { type AnchorLayout, type AnchorPlacement, placeAnchored } from '@telperion/dom-utils/element/anchor-position/anchor-placement';
import { anchorPosition } from '@telperion/dom-utils/element/anchor-position/anchor-position';

/** Where the tooltip's margin box starts in the viewport, CSS px */
export interface TooltipPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * Places the tooltip centred above its category, else below it, and always inside the viewport: moved in from the
 * sides, and over the plot where neither above nor below has room.
 *
 * The popover's own CSS anchor positioning flips but does not move a box in from an edge, and Safari 26 does not
 * do so for `anchor-center` either, so every engine takes this one path.
 */
export class TooltipPosition {
  static readonly #ABOVE: AnchorPlacement = { inline: { floating: 'center', anchor: 'center' }, block: { floating: 'end', anchor: 'start' } };

  /** Iterates the position next to `target` until `signal` aborts: again on every scroll and change of size */
  static async *follow(tooltip: HTMLElement, target: Element, { signal }: { signal?: AbortSignal } = {}): AsyncGenerator<TooltipPoint, void, undefined> {
    // Heard for its changes only: it flips when both axes fit, so near a side it would never open below
    for await (const _ of anchorPosition(tooltip, target, TooltipPosition.#ABOVE, { signal })) yield TooltipPosition.place(TooltipPosition.#layout(tooltip, target));
  }

  /** The position for a measured layout */
  static place(layout: AnchorLayout): TooltipPoint {
    const { floating, margin, viewport } = layout;
    // Without a width the sides always fit, so only the room above and below decides the flip
    const { x, y } = placeAnchored({ ...layout, floating: { width: 0, height: floating.height } }, TooltipPosition.#ABOVE);

    return {
      x: TooltipPosition.#within(x - floating.width / 2, viewport.width - floating.width - margin.left - margin.right),
      y: TooltipPosition.#within(y, viewport.height - floating.height - margin.top - margin.bottom),
    };
  }

  /** `value` from 0 to `last`; 0, where the tooltip starts, wins when it is larger than the viewport */
  static #within(value: number, last: number): number {
    return Math.max(0, Math.min(value, last));
  }

  static #layout(tooltip: HTMLElement, target: Element): AnchorLayout {
    const { marginTop, marginRight, marginBottom, marginLeft } = getComputedStyle(tooltip);
    const { clientWidth, clientHeight } = tooltip.ownerDocument.documentElement;

    return {
      anchor: target.getBoundingClientRect(),
      floating: { width: tooltip.offsetWidth, height: tooltip.offsetHeight },
      margin: { top: parseFloat(marginTop), right: parseFloat(marginRight), bottom: parseFloat(marginBottom), left: parseFloat(marginLeft) },
      viewport: { width: clientWidth, height: clientHeight },
    };
  }
}
