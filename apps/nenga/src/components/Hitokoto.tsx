import { useState } from 'preact/hooks';
import { HITOKOTO } from '../data/phrases.ts';
import { PhraseActions } from './Phrase.tsx';
import { Seg } from './ui.tsx';

export function Hitokoto() {
  const [cat, setCat] = useState(HITOKOTO[0].id);
  const c = HITOKOTO.find((h) => h.id === cat)!;
  return (
    <div>
      <p class="muted">印刷した年賀状に手書きで添える一言です。コピーして使うか、☆ でお気に入りに入れておけます。</p>
      <Seg label="相手・場面" name="hitokoto-cat" value={cat} options={HITOKOTO.map((h) => ({ v: h.id, label: h.label }))} onChange={setCat} />
      <ul class="phrase-list" data-testid="hitokoto-list">
        {c.items.map((t, i) => (
          <li key={t} class="phrase card">
            <p class="phrase-text">{t}</p>
            <PhraseActions text={t} from={`一言（${c.label}）`} label={`一言 ${i + 1}`} />
          </li>
        ))}
      </ul>
    </div>
  );
}
