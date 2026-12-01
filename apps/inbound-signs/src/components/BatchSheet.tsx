import type { ShopProfile } from '../lib/profile';
import type { SignDoc } from '../lib/signDoc';
import { cellLayout, layoutPages, type ImposeMode, type PerSheet } from '../lib/imposition';
import { SignSheet } from './SignSheet';

export interface BatchJob {
  ids: string[];
  perSheet: PerSheet;
  mode: ImposeMode;
}

/** 一括印刷・面付けの印刷面。1 ページごとに改ページする */
export function BatchSheet({ job, docs, profile }: { job: BatchJob; docs: SignDoc[]; profile: ShopProfile }) {
  const byId = new Map(docs.map((d) => [d.id, d]));
  const ids = job.ids.filter((id) => byId.has(id));
  const pages = layoutPages(ids, job.perSheet, job.mode);
  if (job.perSheet === 1) {
    return (
      <div class="batch" data-pages={pages.length}>
        {pages.map((p, i) => (
          <div key={i} class="batch-page">
            <SignSheet doc={byId.get(p[0])!} profile={profile} showReviewMarks={false} />
          </div>
        ))}
      </div>
    );
  }
  const cell = cellLayout(job.perSheet);
  return (
    <div class={`batch batch-${job.perSheet}up`} data-pages={pages.length}>
      {pages.map((p, i) => (
        <div
          key={i}
          class="batch-page impose-page"
          style={{ gridTemplateColumns: `repeat(${cell.cols}, ${cell.cellW}mm)`, gridAutoRows: `${cell.cellH}mm` }}
        >
          {p.map((id, j) => (
            <div key={j} class="impose-cell" data-cell={j}>
              <SignSheet doc={byId.get(id)!} profile={profile} showReviewMarks={false} size={{ w: cell.cellW, h: cell.cellH }} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
