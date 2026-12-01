import { canCreateGroup } from '../lib/plan.ts';
import { formatMoney } from '../lib/money.ts';
import { newId } from '../lib/id.ts';
import { groupTotal } from '../lib/settle.ts';
import type { Group } from '../lib/types.ts';
import { Modal } from './ui.tsx';

type Props = {
  incoming: Group;
  groups: Group[];
  pro: boolean;
  onClose: () => void;
  onImport: (g: Group, mode: 'new' | 'replace') => void;
  onPro: () => void;
};

export function ImportDialog({ incoming, groups, pro, onClose, onImport, onPro }: Props) {
  const existing = groups.find((g) => g.id === incoming.id);
  const canAdd = canCreateGroup(groups.length, pro);
  const newer = existing && incoming.updatedAt < existing.updatedAt;
  return (
    <Modal title="共有されたグループを取り込みますか？" onClose={onClose}>
      <dl class="import-summary">
        <div>
          <dt>グループ</dt>
          <dd>{incoming.name}</dd>
        </div>
        <div>
          <dt>メンバー</dt>
          <dd>{incoming.members.map((m) => m.name).join('、')}</dd>
        </div>
        <div>
          <dt>立替</dt>
          <dd>
            {incoming.expenses.length}件・合計 {formatMoney(groupTotal(incoming), incoming.base)}
          </dd>
        </div>
      </dl>
      {existing && (
        <p class="hint">
          この端末にある「{existing.name}」と同じグループです。取り込むと、端末の内容が共有された内容に置きかわります。
          {newer && <strong> 端末の内容のほうが新しいようです。</strong>}
        </p>
      )}
      {!existing && !canAdd && <p class="error">無料版で保存できるグループの上限に達しています。不要なグループを削除してから取り込んでください。</p>}
      <div class="actions">
        {existing && (
          <button type="button" class="btn primary" onClick={() => onImport(incoming, 'replace')}>
            上書きして取り込む
          </button>
        )}
        {canAdd && (
          <button
            type="button"
            class={existing ? 'btn ghost' : 'btn primary'}
            onClick={() => onImport(existing ? { ...incoming, id: newId('g'), name: `${incoming.name}（コピー）` } : incoming, 'new')}
          >
            {existing ? '別のグループとして取り込む' : '取り込む'}
          </button>
        )}
        {!existing && !canAdd && (
          <button type="button" class="btn ghost" onClick={onPro}>
            Pro について
          </button>
        )}
        <button type="button" class="btn ghost" onClick={onClose}>
          やめる
        </button>
      </div>
    </Modal>
  );
}
