import { describe, expect, it } from 'vitest';

import { isCancelled } from './cancelled';

describe('isCancelled', () => {
  it('knows a sheet closed without a choice, whatever the spelling', () => {
    expect(isCancelled(new Error('Share canceled'))).toBe(true);
    expect(isCancelled(new Error('User cancelled the scan'))).toBe(true);
    expect(isCancelled(new Error('CANCEL'))).toBe(true);
  });

  it('leaves the real errors, and what is not an Error', () => {
    expect(isCancelled(new Error('Network error'))).toBe(false);
    expect(isCancelled('cancel')).toBe(false);
    expect(isCancelled(undefined)).toBe(false);
  });
});
