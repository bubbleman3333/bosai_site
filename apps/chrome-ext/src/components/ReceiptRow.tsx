import type { ComponentChildren } from 'preact';

interface Props {
  label: ComponentChildren;
  value: ComponentChildren;
  testId?: string;
  strong?: boolean;
  valueClass?: string;
}

export function ReceiptRow({ label, value, testId, strong, valueClass }: Props) {
  return (
    <div class={`receipt-row${strong ? ' strong' : ''}`}>
      <span class="k">{label}</span>
      <span class="leader" aria-hidden="true" />
      <span class={`v${valueClass ? ` ${valueClass}` : ''}`} data-testid={testId}>
        {value}
      </span>
    </div>
  );
}
