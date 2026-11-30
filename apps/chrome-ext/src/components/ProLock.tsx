import type { ComponentChildren } from 'preact';
import type { WaitlistSource } from '../core/config';
import { UpgradeButton } from './UpgradeButton';

interface Props {
  source: WaitlistSource;
  title: string;
  description: string;
  /** ぼかして見せる見本（実データではなくダミー） */
  preview: ComponentChildren;
}

export function ProLock({ source, title, description, preview }: Props) {
  return (
    <div class="lock-wrap" data-testid={`lock-${source}`}>
      <div class="lock-blur" aria-hidden="true" aria-disabled="true" inert>
        {preview}
      </div>
      <div class="lock-overlay">
        <div class="lock-title">
          <span aria-hidden="true">🔒 </span>
          {title}は Pro 機能です
        </div>
        <p>{description}</p>
        <UpgradeButton source={source} />
      </div>
    </div>
  );
}
