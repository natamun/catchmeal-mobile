import { useRef, useState } from 'react';

import type { WeightEntry } from '../../data/types/profile';
import { STORED } from '../../hooks/stored';
import { useQuery } from '../../hooks/useQuery';
import { BaseDialog } from '../ui/BaseDialog';
import { WeighInList } from './WeighInList';
import { WeightDialog } from './WeightDialog';

/**
 * The weigh-ins, read again with every change of data, with the dialogs to
 * add or correct one and to see them all. Render `dialogs` once.
 */
export function useWeighIns() {
  const weighIns = useQuery(STORED.weighIns);
  // A weigh-in just saved or deleted shows at once, over the list read
  // before; the list read again after the change replaces it.
  const [patch, setPatch] = useState<{
    over: WeightEntry[] | undefined;
    list: WeightEntry[];
  } | null>(null);
  const hasError = weighIns.hasError;
  const history = hasError
    ? null
    : patch && patch.over === weighIns.data
      ? patch.list
      : (weighIns.data ?? null);
  const [dialog, setDialog] = useState<{
    entry: WeightEntry | null;
    openCount: number;
  }>({ entry: null, openCount: 0 });
  const dialogRef = useRef<HTMLDialogElement>(null);
  const historyRef = useRef<HTMLDialogElement>(null);

  const openDialog = (entry: WeightEntry | null) => {
    setDialog(({ openCount }) => ({ entry, openCount: openCount + 1 }));
    dialogRef.current?.showModal();
  };

  const handleSaved = (saved: WeightEntry) => {
    setPatch({
      over: weighIns.data,
      list: [
        saved,
        ...(history ?? []).filter((entry) => entry.id !== saved.id),
      ].sort((a, b) => b.loggedAt.localeCompare(a.loggedAt)),
    });
  };

  const handleDeleted = (entryId: number) => {
    setPatch({
      over: weighIns.data,
      list: (history ?? []).filter((entry) => entry.id !== entryId),
    });
  };

  const dialogs = (
    <>
      <BaseDialog dialogRef={historyRef} title="Historique des pesées">
        <WeighInList entries={history ?? []} onEdit={openDialog} />
      </BaseDialog>
      <WeightDialog
        dialogRef={dialogRef}
        openCount={dialog.openCount}
        entry={dialog.entry}
        onSaved={handleSaved}
        onDeleted={handleDeleted}
      />
    </>
  );

  return {
    history,
    hasError,
    isLoading: history === null && !hasError,
    retry: weighIns.retry,
    openDialog,
    openHistory: () => historyRef.current?.showModal(),
    dialogs,
  };
}

export type WeighIns = ReturnType<typeof useWeighIns>;
