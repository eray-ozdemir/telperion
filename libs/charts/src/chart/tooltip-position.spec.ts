import { TooltipPosition } from './tooltip-position';

const margin = { top: 8, right: 8, bottom: 8, left: 8 };
const place = (anchor: { left: number; top: number; width?: number; height?: number }, viewport = { width: 375, height: 600 }, floating = { width: 160, height: 100 }) =>
  TooltipPosition.place({ anchor: { width: 60, height: 160, ...anchor }, floating, margin, viewport });

describe('TooltipPosition', () => {
  it('is centred above the category where there is room', () => {
    // The border box is 8px (the margin) after the point: 107 to 267 around 187, ending 8px above 300
    expect(place({ left: 157, top: 300 })).toEqual({ x: 99, y: 184 });
  });

  it('goes below when there is no room above, near a side too', () => {
    expect(place({ left: 157, top: 50 })).toEqual({ x: 99, y: 210 });
    expect(place({ left: 0, top: 50 })).toEqual({ x: 0, y: 210 });
  });

  it('moves in from the sides', () => {
    expect(place({ left: 0, top: 300 }).x).toBe(0);
    expect(place({ left: 315, top: 300 }).x).toBe(375 - 160 - 16);
  });

  it('lies over the plot when there is no room above or below', () => {
    expect(place({ left: 157, top: 50 }, { width: 375, height: 240 }).y).toBe(0);
  });

  it('shows its start when it is larger than the viewport', () => {
    expect(place({ left: 157, top: 50 }, { width: 120, height: 90 })).toEqual({ x: 0, y: 0 });
  });
});
