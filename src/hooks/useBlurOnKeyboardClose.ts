import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * Android keeps the focus when its back button closes the keyboard: this
 * drops it once the page is back to full height, so a list search that hides
 * the tab bar while typing gives it back. Then `onDismiss` runs: the keyboard
 * was put away while the field still had the focus (the back button, or the
 * keyboard's own hide key), not by its enter key or a tap elsewhere, which
 * take the focus first. It runs once what the blur changed is drawn, so it
 * sees the value just typed.
 */
export function useBlurOnKeyboardClose(
  inputRef: RefObject<HTMLInputElement | null>,
  onDismiss?: (() => void) | null,
) {
  const dismiss = useRef(onDismiss);
  useLayoutEffect(() => {
    dismiss.current = onDismiss;
  });

  useEffect(() => {
    let fullHeight = window.innerHeight;
    const handleResize = () => {
      if (window.innerHeight < fullHeight) return;
      fullHeight = window.innerHeight;
      if (document.activeElement === inputRef.current) {
        inputRef.current?.blur();
        window.setTimeout(() => dismiss.current?.());
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [inputRef]);
}
