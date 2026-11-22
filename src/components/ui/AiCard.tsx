import { useState, type ReactNode } from 'react';
import { Share2 } from 'lucide-react';

import { shareText } from '../../native/shareText';
import { SECONDARY_BUTTON_CLASS } from './buttonStyle';
import { Card } from './Card';
import { useToast } from './toastContext';

const TITLE = 'Demander à une IA';

/** One text to send, behind its own button. */
export interface AiShare {
  label: string;
  /** Built when the button is tapped. */
  text: () => string | Promise<string>;
  disabled?: boolean;
}

interface AiCardProps {
  shares: AiShare[];
  /** Below the buttons, such as the import of the AI's answer. */
  children?: ReactNode;
}

/**
 * The card that hands a text to Android's share menu, for an AI app or to
 * copy it, the same wherever the app talks to an AI (stats, recipe, recipe
 * editor): one button per text.
 */
export function AiCard({ shares, children }: AiCardProps) {
  const showToast = useToast();
  const [isBusy, setIsBusy] = useState(false);

  const share = async ({ text }: AiShare) => {
    setIsBusy(true);
    try {
      await shareText(TITLE, await text());
    } catch {
      showToast('Partage impossible');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Card title={TITLE}>
      {/* Stacked: two labels side by side would wrap on a phone. */}
      <div className="flex flex-col gap-3">
        {shares.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => void share(item)}
            disabled={item.disabled || isBusy}
            className={SECONDARY_BUTTON_CLASS}
          >
            <Share2 className="h-4 w-4" />
            {item.label}
          </button>
        ))}
      </div>
      {children}
    </Card>
  );
}
