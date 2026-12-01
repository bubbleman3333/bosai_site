import { openUpgrade } from '../ui/navigation';
import type { WaitlistSource } from '../core/config';

interface Props {
  source: WaitlistSource;
  small?: boolean;
  label?: string;
}

export function UpgradeButton({ source, small, label = 'Pro にアップグレード' }: Props) {
  return (
    <button
      type="button"
      class={`btn btn-accent${small ? ' btn-sm' : ''}`}
      data-testid={`upgrade-${source}`}
      onClick={() => openUpgrade(source)}
    >
      {label}
    </button>
  );
}
