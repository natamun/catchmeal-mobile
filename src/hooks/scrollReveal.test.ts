import { describe, expect, it } from 'vitest';

import {
  HIDE_AFTER_PX,
  revealOnScroll,
  SHOW_AFTER_PX,
  type RevealState,
} from './scrollReveal';

const SHOWN: RevealState = { hidden: false, anchor: 0 };
const BAR = 60;

/** The state after scrolling through each position in turn. */
const scroll = (positions: number[], from = SHOWN) =>
  positions.reduce((state, top) => revealOnScroll(state, top, BAR), from);

describe('revealOnScroll', () => {
  it('hides the bar once the list goes down past it', () => {
    expect(scroll([40, 80, 120]).hidden).toBe(true);
  });

  it('keeps the bar while the list has not gone past it', () => {
    expect(scroll([20, 40, BAR]).hidden).toBe(false);
  });

  it('keeps the bar for a shake smaller than the threshold', () => {
    const shown = scroll([300, 200]);

    expect(revealOnScroll(shown, 200 + HIDE_AFTER_PX - 1, BAR).hidden).toBe(
      false,
    );
  });

  it('brings it back as soon as the list goes up a little', () => {
    const hidden = scroll([100, 400, 800]);

    expect(revealOnScroll(hidden, 800 - SHOW_AFTER_PX + 1, BAR).hidden).toBe(
      true,
    );
    expect(revealOnScroll(hidden, 800 - SHOW_AFTER_PX, BAR).hidden).toBe(false);
  });

  it('measures the way back from where the list turned', () => {
    // Down to 900 then up 5: the 8 px count from 900, not from 800.
    expect(scroll([100, 800, 900, 895]).hidden).toBe(true);
    expect(scroll([100, 800, 900, 892]).hidden).toBe(false);
  });

  it('shows it at the very top', () => {
    expect(scroll([100, 800, 0]).hidden).toBe(false);
  });
});
