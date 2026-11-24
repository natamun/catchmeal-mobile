/**
 * Whether an Android sheet or screen was closed without a choice: the plugins
 * then reject with a message about a cancel, which is not an error.
 */
export function isCancelled(error: unknown) {
  return error instanceof Error && /cancel/i.test(error.message);
}
