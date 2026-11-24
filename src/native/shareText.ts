import { Share } from '@capacitor/share';

import { isCancelled } from './cancelled';

/**
 * Hands a text to Android's share menu (Claude, ChatGPT, notes, or Copy). Closing
 * the menu without choosing is not an error.
 */
export async function shareText(title: string, text: string) {
  try {
    await Share.share({ title, text, dialogTitle: title });
  } catch (error) {
    if (!isCancelled(error)) {
      throw error;
    }
  }
}
