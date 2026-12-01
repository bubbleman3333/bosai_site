import { useMemo, useState } from 'preact/hooks';
import { SCENARIOS, checkStrength, crackSeconds, formatDuration } from '../lib/strength.ts';
import { Meter, type Ctx } from './ui.tsx';

const KIND_LABEL = { common: 'よく使われる言葉', keyboard: 'キーボードの並び', sequence: '連続', repeat: '繰り返し', date: '日付', year: '西暦' } as const;

/** 強度チェック。入力は state にだけ持ち、保存も送信もしない */
export function CheckTool(_: { ctx: Ctx }) {
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const r = useMemo(() => checkStrength(pw), [pw]);
  const c = r.classes;
  return (
    <div class="tool" id="tool-check">
      <section class="card result-card" aria-labelledby="ck-h">
        <h2 id="ck-h" class="card-h">パスワードの強さを調べる</h2>
        <p class="privacy-banner" role="note">
          <strong>
            <span aria-hidden="true">🔒 </span>入力したパスワードは送信しません・保存しません。</strong>判定はこの端末の中だけで行います（通信を切っても動きます）。
        </p>
        <div class="field">
          <label for="ck-input">調べるパスワード</label>
          <div class="pw-input">
            <input
              id="ck-input"
              type={show ? 'text' : ('password' as 'text')}
              value={pw}
              autocomplete="off"
              autocapitalize="off"
              spellcheck={false}
              data-lpignore="true"
              data-1p-ignore
              onInput={(e) => setPw(e.currentTarget.value)}
            />
            <button type="button" class="btn small" aria-pressed={show} onClick={() => setShow(!show)}>
              {show ? '隠す' : '表示'}
            </button>
            <button type="button" class="btn small" onClick={() => setPw('')} disabled={!pw}>
              消す
            </button>
          </div>
          <small class="hint">本番で使っているパスワードを入れるのが心配なら、似た作りのものでお試しください。</small>
        </div>
        <Meter bits={r.bits} label="判定" id="ck-meter" />
        <dl class="facts" aria-live="polite">
          <div>
            <dt>文字数</dt>
            <dd data-testid="ck-len">{r.length} 文字</dd>
          </div>
          <div>
            <dt>使っている文字</dt>
            <dd>
              {[c.upper && '英大文字', c.lower && '英小文字', c.digits && '数字', c.symbols && '記号', c.other && 'その他（全角など）'].filter(Boolean).join('・') || '—'}（{r.pool} 種類）
            </dd>
          </div>
          <div>
            <dt>見かけのエントロピー</dt>
            <dd>{r.naiveBits.toFixed(1)} ビット</dd>
          </div>
          <div>
            <dt>パターンを考えたエントロピー</dt>
            <dd data-testid="ck-bits">{r.bits.toFixed(1)} ビット</dd>
          </div>
        </dl>
      </section>

      <section class="card" aria-labelledby="ck-time-h">
        <h2 id="ck-time-h" class="card-h">見つかるまでの時間の目安</h2>
        <table class="crack">
          <caption class="sr-only">攻撃の方法ごとの、見つかるまでの平均時間</caption>
          <thead>
            <tr>
              <th scope="col">攻撃の前提</th>
              <th scope="col">平均の時間</th>
            </tr>
          </thead>
          <tbody>
            {SCENARIOS.map((s) => (
              <tr key={s.id}>
                <th scope="row">
                  {s.label}
                  <small>{s.note}</small>
                </th>
                <td data-testid={`crack-${s.id}`}>{pw ? formatDuration(crackSeconds(r.bits, s.rate)) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p class="note">
          前提: 攻撃者がこのパスワードの作り方（文字の種類・よくある言葉や並び）を知っていて、候補を順に試し、半分を試したところで見つかるとした平均です。実際の時間は、サービスの保存方法や攻撃者の設備で大きく変わります。あくまで目安としてお使いください。
        </p>
      </section>

      {pw && (r.warnings.length > 0 || r.suggestions.length > 0 || r.patterns.length > 0) && (
        <section class="card" aria-labelledby="ck-adv-h">
          <h2 id="ck-adv-h" class="card-h">気をつけたい点と改善案</h2>
          {r.patterns.length > 0 && (
            <ul class="patterns" aria-label="見つかったパターン">
              {r.patterns.map((m, i) => (
                <li key={i}>
                  <span class="tag">{KIND_LABEL[m.kind]}</span>
                  <code>{m.token}</code>
                </li>
              ))}
            </ul>
          )}
          {r.warnings.length > 0 && (
            <ul class="warn-list">
              {r.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          {r.suggestions.length > 0 && (
            <ul class="tip-list">
              {r.suggestions.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
