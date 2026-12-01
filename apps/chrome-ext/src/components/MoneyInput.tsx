import type { Ref } from 'preact';

interface Props {
  id: string;
  label: string;
  value: string;
  onInput: (v: string) => void;
  invalid?: boolean;
  placeholder?: string;
  testId?: string;
  inputRef?: Ref<HTMLInputElement>;
  allowNegative?: boolean;
}

export function MoneyInput({ id, label, value, onInput, invalid, placeholder, testId, inputRef }: Props) {
  return (
    <div class="field">
      <label for={id}>{label}</label>
      <div class={`money${invalid ? ' is-invalid' : ''}`}>
        <span class="yen" aria-hidden="true">¥</span>
        <input
          ref={inputRef}
          id={id}
          class="input"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={placeholder ?? '0'}
          value={value}
          aria-invalid={invalid ? 'true' : undefined}
          data-testid={testId}
          onInput={(e) => onInput((e.currentTarget as HTMLInputElement).value)}
        />
      </div>
    </div>
  );
}
