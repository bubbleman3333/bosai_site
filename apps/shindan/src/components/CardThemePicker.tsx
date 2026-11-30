import { useRef } from 'preact/hooks';
import type { ComponentChildren } from 'preact';

/** チップ見た目のラジオグループ（矢印キーで移動できる） */
export function ChipRadio<T extends string>(props: {
  label: string;
  options: { value: T; label: ComponentChildren }[];
  value: T;
  onChange: (v: T) => void;
  testId?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const idx = props.options.findIndex((o) => o.value === props.value);
  const move = (d: number) => {
    const next = props.options[(idx + d + props.options.length) % props.options.length];
    props.onChange(next.value);
    requestAnimationFrame(() => ref.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus());
  };
  return (
    <div class="picker-row">
      <span class="picker-label" id={`${props.testId}-label`}>{props.label}</span>
      <div class="chips" role="radiogroup" aria-labelledby={`${props.testId}-label`} ref={ref} data-testid={props.testId}>
        {props.options.map((o) => (
          <button
            type="button"
            role="radio"
            key={o.value}
            class="chip"
            aria-checked={o.value === props.value}
            tabIndex={o.value === props.value ? 0 : -1}
            onClick={() => props.onChange(o.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                e.preventDefault();
                move(1);
              } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                e.preventDefault();
                move(-1);
              }
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
