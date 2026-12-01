import { FREE_GROUP_LIMIT, PRO_WAITLIST_MAILTO } from '../lib/plan.ts';
import { Modal } from './ui.tsx';

export type ProReason = 'groups' | 'csv' | 'teaser';

const LEAD: Record<ProReason, string> = {
  groups: `無料版で保存できるグループは ${FREE_GROUP_LIMIT} つまでです。使い終わったグループを削除すると、新しく作れます。`,
  csv: 'CSV 出力は Pro 版の機能です（準備中）。',
  teaser: 'Tatekae Pro は現在準備中です。',
};

export function ProDialog({ reason, onClose }: { reason: ProReason; onClose: () => void }) {
  return (
    <Modal title="Tatekae Pro（準備中）" onClose={onClose}>
      <p>{LEAD[reason]}</p>
      <ul class="pro-features">
        <li>グループ数の上限なし（無料版は {FREE_GROUP_LIMIT} つまで）</li>
        <li>立替の明細と精算結果を CSV で書き出し（Excel・スプレッドシートで開けます）</li>
      </ul>
      <p class="hint">料金や提供開始日が決まりしだいお知らせします。事前登録をしても料金はかかりません。</p>
      <div class="actions">
        {PRO_WAITLIST_MAILTO ? (
          <a class="btn primary" href={PRO_WAITLIST_MAILTO}>
            メールで事前登録する
          </a>
        ) : (
          <p class="hint">事前登録の受付は準備中です。</p>
        )}
        <button type="button" class="btn ghost" onClick={onClose}>
          閉じる
        </button>
      </div>
    </Modal>
  );
}
