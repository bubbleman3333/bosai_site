import type { PlatformConfig, PlatformId } from '../core/types';

interface Props {
  platforms: PlatformConfig[];
  value: PlatformId;
  onChange: (id: PlatformId) => void;
}

export function PlatformTabs({ platforms, value, onChange }: Props) {
  return (
    <div class="tabs" role="tablist" aria-label="出品先">
      {platforms.map((p) => (
        <button
          key={p.id}
          type="button"
          role="tab"
          aria-selected={p.id === value}
          data-testid={`platform-${p.id}`}
          onClick={() => onChange(p.id)}
        >
          {p.name}
        </button>
      ))}
    </div>
  );
}
