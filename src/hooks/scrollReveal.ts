/** Pixels scrolled down before a bar hides, so a small shake leaves it. */
export const HIDE_AFTER_PX = 12;
/** Pixels scrolled back up before it comes back. */
export const SHOW_AFTER_PX = 8;

/** Whether the bar is hidden, and where the scroll last turned. */
export interface RevealState {
  hidden: boolean;
  /** The scroll position the next turn is measured from. */
  anchor: number;
}

/**
 * Where a bar at the top of a list stands after a scroll to `top`: it hides
 * once the list goes down past the bar itself (`barHeight`), and comes back
 * as soon as it goes up a little, or at the very top. The anchor follows the
 * scroll while it keeps its direction.
 */
export function revealOnScroll(
  state: RevealState,
  top: number,
  barHeight: number,
): RevealState {
  if (top <= 0) return { hidden: false, anchor: 0 };
  if (state.hidden) {
    if (top > state.anchor) return { hidden: true, anchor: top };
    if (state.anchor - top >= SHOW_AFTER_PX) {
      return { hidden: false, anchor: top };
    }
    return state;
  }
  if (top < state.anchor) return { hidden: false, anchor: top };
  if (top - state.anchor >= HIDE_AFTER_PX && top > barHeight) {
    return { hidden: true, anchor: top };
  }
  return state;
}
