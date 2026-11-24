import { useState, type ReactNode } from 'react';

import { PageLoading } from '../ui/Card';
import { FlowHeader } from './FlowHeader';

interface Props<T extends { id: number }> {
  /** The id in the URL, or "new" to write a new item. */
  id: string;
  /** The library the item is looked for in. */
  items: T[];
  isReady: boolean;
  hasError: boolean;
  /** The header of the page when it cannot show the item. */
  title: string;
  subtitle: string;
  /** What the page says when the library cannot be read. */
  loadError: string;
  /** What it says when the item is gone. */
  gone: string;
  onClose: () => void;
  /** The page itself, for the item it opened on (null for a new one). */
  children: (opened: T | null) => ReactNode;
}

/**
 * A flow page that edits one item of a library (a library meal, a favorite
 * session), or writes a new one: a spinner while the library loads, a message
 * when it cannot be read or the item is gone, else the page. The item stays
 * as the page opened on it, so it still shows while the page slides away once
 * deleted.
 */
export function LibraryItemPage<T extends { id: number }>({
  id,
  items,
  isReady,
  hasError,
  title,
  subtitle,
  loadError,
  gone,
  onClose,
  children,
}: Props<T>) {
  const isNew = id === 'new';
  const [opened, setOpened] = useState<T | null | undefined>(undefined);
  if (isReady && opened === undefined) {
    setOpened(
      isNew ? null : (items.find((item) => item.id === Number(id)) ?? null),
    );
  }

  let content;
  if (hasError) {
    content = (
      <>
        <FlowHeader title={title} subtitle={subtitle} onClose={onClose} />
        <p className="py-8 text-center text-sm text-theme-600">{loadError}</p>
      </>
    );
  } else if (opened === undefined) {
    content = <PageLoading />;
  } else if (!isNew && opened === null) {
    content = (
      <>
        <FlowHeader title={title} subtitle={subtitle} onClose={onClose} />
        <p className="py-8 text-center text-sm text-theme-600">{gone}</p>
      </>
    );
  } else {
    content = children(opened);
  }

  return <div className="flex flex-1 flex-col gap-4">{content}</div>;
}
