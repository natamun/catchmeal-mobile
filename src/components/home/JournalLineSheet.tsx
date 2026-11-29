import { useState } from 'react';

import { failureMessage } from '../../utils/failureMessage';
import { replaceLoggedLines } from '../meal/api';
import { draftsToInput, type MealItemDraft } from '../meal/draft';
import { draftRow } from '../meal/draftRow';
import { ItemSheet } from '../ui/ItemSheet';
import { useToast } from '../ui/toastContext';

/** A row of the journal: its lines in the database, as one item to edit. */
export interface JournalLine {
  itemIds: number[];
  draft: MealItemDraft;
}

interface Props {
  open: boolean;
  onClose: () => void;
  /** Kept once the sheet closes, so it still shows while sliding away. */
  line: JournalLine | null;
}

/**
 * The sheet of a journal row: its quantity to change, or the row to remove.
 * Like the sheet of a meal being logged, closing it keeps the change, however
 * it closes (×, back button, swipe, a tap outside): the journal is saved
 * then, and a toast says so. Remount it (key) at each opening to start again
 * from the row.
 */
export function JournalLineSheet({ open, onClose, line }: Props) {
  const showToast = useToast();
  const [draft, setDraft] = useState(line?.draft ?? null);

  const write = async (next: MealItemDraft | null) => {
    if (!line) return;
    try {
      await replaceLoggedLines(
        line.itemIds,
        next ? draftsToInput([next])[0] : null,
      );
      showToast(next ? 'Journal mis à jour' : 'Retiré du journal');
    } catch (err: unknown) {
      showToast(failureMessage(err, 'Modification impossible, réessayez.'));
    }
  };

  /**
   * Closes the sheet, then removes the row or saves its new quantity. The
   * sheet tells its closing again once its dialog closes: only the first
   * time counts, while it is still open.
   */
  const close = (remove: boolean) => {
    if (!open) return;
    onClose();
    if (remove) void write(null);
    else if (draft && draft.quantity !== line?.draft.quantity) {
      void write(draft);
    }
  };

  const row = draft && draftRow(draft, setDraft, () => close(true), true);

  return (
    <ItemSheet
      open={open && row !== null}
      onClose={() => close(false)}
      title={row?.name ?? ''}
      onRemove={() => close(true)}
      detail={row?.detail}
      aside={row?.aside}
    >
      {row?.editor}
    </ItemSheet>
  );
}
