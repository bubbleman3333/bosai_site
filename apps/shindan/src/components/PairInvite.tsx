import type { TypeDef } from '../quizzes/types';
import { quizPrefix } from '../quizzes/paths';
import { siteRoot } from '../lib/share';
import { BASE, SITE_URL } from '../lib/config';
import { pairId } from '../lib/pair';
import { t } from '../lib/i18n';
import { safe } from '../lib/storage';
import { Animal } from './Animal';
import { Link } from './Link';
import { ShareRow } from './ShareButtons';
import { useQuiz } from './QuizContext';

/** sessionStorage のおさそい元タイプ（不正な値は無視） */
export function loadWith(key: string, valid: (id: string) => boolean): string | null {
  const v = safe(() => sessionStorage.getItem(key), null);
  return v && valid(v) ? v : null;
}

/** 結果画面の「友だちとの相性を見る」: おさそいリンク＋チップで相手を選ぶ */
export function PairInvite({ type }: { type: TypeDef }) {
  const { def, ui, path, elements } = useQuiz();
  const url = `${siteRoot(SITE_URL, BASE)}${quizPrefix(def)}?with=${type.id}`;
  return (
    <section class="panel" aria-labelledby="pair-invite-title" data-testid="pair-invite">
      <h2 class="section-title" id="pair-invite-title">{ui.pairInviteTitle}</h2>
      <p style={{ margin: '0 0 12px' }}>{ui.pairInviteLead}</p>
      <ShareRow
        text={t(ui.pairInviteText, { name: type.name })}
        url={url}
        hashtag={def.hashtag}
        variant="invite"
        event="pair_invite_click"
        props={{}}
        ui={{ shareX: ui.inviteX, shareLine: ui.inviteLine, copyLink: ui.inviteCopy, copied: ui.copied }}
      />
      <p class="muted" style={{ margin: '16px 0 8px', fontSize: '14px' }}>{ui.pairPickLead}</p>
      <div class="chips pair-chips">
        {def.types.map((tp) => (
          <Link key={tp.id} href={path.pair(...(pairId(type.id, tp.id, def).split('_') as [string, string]))} class="chip chip-link">
            <span class="dot" style={{ background: elements[tp.main].color }} aria-hidden="true" />
            {tp.name}
          </Link>
        ))}
      </div>
    </section>
  );
}

/** おさそい経由で診断したとき、結果の最上部に出すカード */
export function WithCard({ me, withId }: { me: TypeDef; withId: string }) {
  const { def, ui, path, typeMap } = useQuiz();
  const other = typeMap[withId];
  if (!other) return null;
  const [a, b] = pairId(me.id, other.id, def).split('_');
  return (
    <Link href={path.pair(a, b)} class="with-card">
      <Animal type={other} decorative />
      <span>{t(ui.pairWithCard, { name: other.name })}</span>
    </Link>
  );
}
