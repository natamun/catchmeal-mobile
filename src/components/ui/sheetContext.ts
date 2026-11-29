import { createContext, useContext } from 'react';

/** Closes the sheet the caller is in, as its × does. */
export const SheetCloseContext = createContext<(() => void) | null>(null);

/**
 * The way to close the sheet a control sits in, or null outside a sheet:
 * a field typed in a sheet closes it with the keyboard (QuantityStepper).
 */
export function useSheetClose() {
  return useContext(SheetCloseContext);
}
