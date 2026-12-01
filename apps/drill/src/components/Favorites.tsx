/** お気に入りの設定（名前をつけて端末に保存） */
import { useState } from 'preact/hooks';
import type { Settings } from '../lib/settings.ts';

export type Fav = { name: string; s: Settings; at: number };
export const MAX_FAVS = 30;

export function Favorites({ favs, current, onSave, onLoad, onDelete }: { favs: Fav[]; current: string; onSave: (name: string) => void; onLoad: (f: Fav) => void; onDelete: (f: Fav) => void }) {
  const [name, setName] = useState('');
  return (
    <section class="card" aria-labelledby="fav-h">
      <h2 class="card-h" id="fav-h">
        お気に入りの設定
      </h2>
      <form
        class="fav-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(name.trim() || current);
          setName('');
        }}
      >
        <div class="field">
          <label for="fav-name">名前をつけて保存</label>
          <input id="fav-name" type="text" maxLength={30} value={name} placeholder={current} onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
        </div>
        <button type="submit" class="btn">
          ☆ 保存
        </button>
      </form>
      {favs.length ? (
        <ul class="favs">
          {favs.map((f, i) => (
            <li key={`${i}-${f.name}`}>
              <button type="button" class="fav-load" onClick={() => onLoad(f)}>
                {f.name}
              </button>
              <button type="button" class="btn-icon" aria-label={`「${f.name}」を消す`} onClick={() => onDelete(f)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p class="muted small">よく使う設定（単元・レベル・問題数・紙）を保存すると、次からワンタップで呼び出せます。</p>
      )}
    </section>
  );
}
