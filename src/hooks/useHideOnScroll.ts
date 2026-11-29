import { useEffect, type RefObject } from 'react';

import { revealOnScroll, type RevealState } from './scrollReveal';

/**
 * Hides a bar stuck at the top of a tab while its page scrolls down, and
 * shows it again as soon as the page scrolls up (see revealOnScroll). It
 * only sets `data-hidden` on the bar, at each change, for the bar's own
 * classes to slide it away: nothing is drawn again while the page scrolls.
 * The page is the tab's scroller in AppLayout (`data-tab-scroller`).
 */
export function useHideOnScroll(barRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const bar = barRef.current;
    const scroller = bar?.closest('[data-tab-scroller]');
    if (!bar || !scroller) return;
    let state: RevealState = { hidden: false, anchor: scroller.scrollTop };
    const handleScroll = () => {
      const next = revealOnScroll(state, scroller.scrollTop, bar.offsetHeight);
      if (next.hidden !== state.hidden) {
        bar.dataset.hidden = String(next.hidden);
      }
      state = next;
    };
    scroller.addEventListener('scroll', handleScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', handleScroll);
  }, [barRef]);
}
