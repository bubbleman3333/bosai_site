/** ホーム: 作る・幹事のイベント・回答したイベント・初回ガイド・設定 */
import { useState } from 'preact/hooks';
import { shortJa } from '../lib/date.ts';
import { FREE_LIMIT, type Theme } from '../lib/storage.ts';
import { TEMPLATES } from '../lib/templates.ts';
import type { EventRecord, MyAnswer } from '../lib/types.ts';
import { AdSlot } from './AdSlot.tsx';
import { Dialog, Empty } from './ui.tsx';

type Props = {
  events: EventRecord[];
  mine: MyAnswer[];
  pro: boolean;
  tpl?: string;
  guide: boolean;
  theme: Theme;
  email: string;
  onTheme: (t: Theme) => void;
  onCloseGuide: () => void;
  onNew: (tpl?: string) => void;
  onDemo: () => void;
  onOpen: (id: string) => void;
  onOpenMine: (id: string) => void;
  onDeleteMine: (id: string) => void;
  onHelp: () => void;
};

export function Home(p: Props) {
  const [pro, setPro] = useState(false);
  const sorted = p.events.slice().sort((a, b) => b.updatedAt - a.updatedAt);
  return (
    <div class="view home">
      {p.guide && (
        <section class="card guide" aria-labelledby="guide-h">
          <h2 id="guide-h" class="view-h">
            はじめての方へ：3 ステップで集まります
          </h2>
          <ol class="guide-steps">
            <li>
              <span class="gs-n">1</span>
              <span>
                <strong>幹事がイベントを作る</strong>候補日をカレンダーで選んで、URL を LINE で送ります。
              </span>
            </li>
            <li>
              <span class="gs-n">2</span>
              <span>
                <strong>参加者が回答する</strong>URL を開いて ○△× を入れ、出てきた「回答コード」を LINE で幹事に返します。
              </span>
            </li>
            <li>
              <span class="gs-n">3</span>
              <span>
                <strong>幹事が貼り付ける</strong>届いたメッセージをまとめて貼ると、集計表とおすすめの日ができます。
              </span>
            </li>
          </ol>
          <p class="muted small">登録・ログインは不要。入力した内容はサーバーに送られず、この端末とやりとりする URL の中だけにあります。</p>
          <div class="btn-row">
            <button type="button" class="btn" onClick={p.onDemo}>
              サンプルで試す
            </button>
            <button type="button" class="btn" onClick={p.onCloseGuide}>
              閉じる
            </button>
          </div>
        </section>
      )}

      <section class="card create" aria-labelledby="create-h">
        <h2 id="create-h" class="view-h">
          イベントを作る
        </h2>
        <button type="button" class="btn btn-primary btn-big" onClick={() => p.onNew(p.tpl)}>
          ＋ イベントを作る
        </button>
        <p class="muted small">テンプレートから:</p>
        <ul class="tpl-quick">
          {TEMPLATES.map((t) => (
            <li key={t.id}>
              <button type="button" class="chip" onClick={() => p.onNew(t.id)}>
                <span aria-hidden="true">{t.emoji}</span> {t.label}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section class="card" aria-labelledby="mine-h">
        <h2 id="mine-h" class="view-h">
          幹事のイベント <span class="count">{p.events.length} 件</span>
        </h2>
        {sorted.length ? (
          <ul class="ev-list">
            {sorted.map((r) => (
              <li key={r.def.id}>
                <button type="button" class="ev-item" onClick={() => p.onOpen(r.def.id)}>
                  <span class={`kind-badge ${r.def.kind}`}>{r.def.kind === 'schedule' ? '日程調整' : '出欠'}</span>
                  <span class="ev-title">{r.def.title}</span>
                  <span class="ev-meta">
                    回答 {r.answers.length} 人
                    {r.def.deadline && ` ・ 締め切り ${shortJa(r.def.deadline)}`}
                    {r.decided !== null && r.def.kind === 'schedule' && ' ・ 決定済み'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>まだイベントがありません。「イベントを作る」か「サンプルで試す」からどうぞ。</Empty>
        )}
        {!p.pro && (
          <p class="muted small">
            無料版は {FREE_LIMIT} 件まで保存できます。{' '}
            <button type="button" class="link-btn" onClick={() => setPro(true)}>
              Pro（準備中）について
            </button>
          </p>
        )}
      </section>

      {p.mine.length > 0 && (
        <section class="card" aria-labelledby="answered-h">
          <h2 id="answered-h" class="view-h">
            回答したイベント
          </h2>
          <ul class="ev-list">
            {p.mine
              .slice()
              .sort((a, b) => b.savedAt - a.savedAt)
              .map((m) => (
                <li key={m.def.id} class="ev-row">
                  <button type="button" class="ev-item" onClick={() => p.onOpenMine(m.def.id)}>
                    <span class="ev-title">{m.def.title}</span>
                    <span class="ev-meta">
                      {m.answer.name} として回答 ・ {new Date(m.savedAt).toLocaleDateString('ja-JP')}
                    </span>
                  </button>
                  <button type="button" class="icon-btn small" aria-label={`「${m.def.title}」を履歴から消す`} onClick={() => p.onDeleteMine(m.def.id)}>
                    ×
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}

      <section class="card settings" aria-labelledby="set-h">
        <h2 id="set-h" class="view-h">
          表示
        </h2>
        <fieldset class="seg small-seg">
          <legend>画面の明るさ</legend>
          {(['auto', 'light', 'dark'] as Theme[]).map((t) => (
            <label key={t}>
              <input type="radio" name="theme" checked={p.theme === t} onChange={() => p.onTheme(t)} />
              <span>{t === 'auto' ? '端末に合わせる' : t === 'light' ? 'ライト' : 'ダーク'}</span>
            </label>
          ))}
        </fieldset>
        <div class="btn-row">
          <button type="button" class="link-btn" onClick={p.onHelp}>
            キーボード操作（?）
          </button>
          {!p.guide && (
            <button type="button" class="link-btn" onClick={p.onDemo}>
              サンプルで試す
            </button>
          )}
        </div>
      </section>
      <AdSlot />
      <ProDialog open={pro} onClose={() => setPro(false)} email={p.email} />
    </div>
  );
}

export function ProDialog({ open, onClose, email, limitHit }: { open: boolean; onClose: () => void; email: string; limitHit?: boolean }) {
  const mail = email ? `mailto:${email}?subject=${encodeURIComponent('【Pro 事前登録】Hiroba')}` : '';
  return (
    <Dialog open={open} onClose={onClose} title="Hiroba Pro（準備中）">
      {limitHit && (
        <p class="error" role="alert">
          無料版で保存できるイベントは {FREE_LIMIT} 件までです。使い終わったイベントを削除すると新しく作れます。
        </p>
      )}
      <ul class="pro-list">
        <li>保存できるイベント数が無制限</li>
        <li>広告なし</li>
        <li>集計表の画像保存・名簿の使い回し（予定）</li>
      </ul>
      <p class="muted small">現在は準備中で、お支払いは発生しません。提供開始のお知らせを希望される方はご連絡ください。</p>
      <div class="btn-row end">
        {mail ? (
          <a class="btn btn-primary" href={mail}>
            事前登録（メール）
          </a>
        ) : (
          <span class="muted small">事前登録の受付は準備中です</span>
        )}
        <button type="button" class="btn" onClick={onClose}>
          閉じる
        </button>
      </div>
    </Dialog>
  );
}
