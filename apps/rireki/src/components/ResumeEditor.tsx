import { useState } from 'preact/hooks';
import { BOX, estimateLines, motivationBox } from '../core/layout.ts';
import type { Resume } from '../core/types.ts';
import { ageAt, dateText } from '../core/wareki.ts';
import { PhotoCropper } from './PhotoCropper.tsx';
import { RowsEditor } from './RowsEditor.tsx';
import { Segmented, Select, TextArea, TextField } from './ui.tsx';

type Props = { r: Resume; set: (patch: Partial<Resume>) => void; today: string; goHayami: () => void; goExamples: (k: 'motivation' | 'wish') => void };

export function ResumeEditor({ r, set, today, goHayami, goExamples }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const mb = motivationBox(r.format);
  const ml = estimateLines(r.motivation, mb.per);
  const wl = estimateLines(r.wish, BOX.wish.per);
  const age = ageAt(r.birth, r.date || today);
  return (
    <div class="editor" data-testid="resume-editor">
      <section class="ed-sec" id="sec-format" aria-labelledby="h-format">
        <h3 id="h-format">様式と用紙</h3>
        <div class="grid2">
          <Segmented
            label="様式"
            name="format"
            testId="format"
            value={r.format}
            onChange={(format) => set({ format })}
            options={[
              { v: 'mhlw', t: '厚生労働省の様式例' },
              { v: 'jis', t: 'JIS 規格の様式' },
            ]}
          />
          <Segmented label="用紙" name="paper" testId="paper" value={r.paper} onChange={(paper) => set({ paper })} options={[{ v: 'A4', t: 'A4' }, { v: 'B5', t: 'B5' }]} />
          <Segmented label="年の表記" name="era" testId="era" value={r.era} onChange={(era) => set({ era })} options={[{ v: 'wareki', t: '和暦（令和）' }, { v: 'seireki', t: '西暦' }]} />
          <Segmented label="文字" name="font" value={r.font} onChange={(font) => set({ font })} options={[{ v: 'mincho', t: '明朝' }, { v: 'gothic', t: 'ゴシック' }]} />
        </div>
        <p class="hint">
          {r.format === 'mhlw'
            ? '厚生労働省の様式例: 性別の記入は任意。通勤時間・扶養家族・配偶者の欄はありません。'
            : 'JIS 規格の様式（従来型）: 性別・通勤時間・扶養家族数・配偶者の欄があります。'}
        </p>
      </section>

      <section class="ed-sec" id="sec-basic" aria-labelledby="h-basic">
        <h3 id="h-basic">基本情報</h3>
        <div class="grid2">
          <TextField label="記入日（提出する日）" type="date" value={r.date} field="date" onInput={(date) => set({ date })} hint={r.date ? `${dateText(r.date, r.era)}現在` : '郵送なら投函日、持参なら持参日'} />
          <TextField label="生年月日" type="date" value={r.birth} field="birth" onInput={(birth) => set({ birth })} hint={r.birth && age !== null ? `${dateText(r.birth, r.era)}生（満 ${age} 歳）` : undefined} />
          <TextField label="氏名" value={r.name} field="name" onInput={(name) => set({ name })} autoComplete="name" placeholder="山田 花子" />
          <TextField label="ふりがな" value={r.kana} field="kana" onInput={(kana) => set({ kana })} placeholder="やまだ はなこ" />
          <TextField
            label={r.format === 'mhlw' ? '性別（任意）' : '性別'}
            value={r.gender}
            field="gender"
            onInput={(gender) => set({ gender })}
            hint={r.format === 'mhlw' ? '書かなくてもかまいません。' : '空欄なら「男・女」と印刷されます（手書きで丸をつけられます）。'}
          />
        </div>
      </section>

      <section class="ed-sec" id="sec-photo" aria-labelledby="h-photo">
        <h3 id="h-photo">写真（縦 4cm × 横 3cm）</h3>
        <div class="photo-ed">
          <div class="photo-thumb" data-field="photo" tabIndex={-1}>
            {r.photo ? <img src={r.photo} alt="切り抜いた写真" data-testid="photo-thumb" /> : <span>写真なし</span>}
          </div>
          <div>
            <label class="btn file-btn">
              画像を選ぶ
              <input
                type="file"
                accept="image/*"
                data-testid="photo-input"
                onChange={(e) => {
                  const f = e.currentTarget.files?.[0] ?? null;
                  setFile(f);
                  e.currentTarget.value = '';
                }}
              />
            </label>
            {r.photo && (
              <button type="button" class="btn ghost" onClick={() => set({ photo: '' })} data-testid="photo-clear">
                写真を外す
              </button>
            )}
            <p class="hint">画像は外部に送信しません。この端末の中で切り抜き、下書きと一緒にこの端末にだけ保存します。写真なしで印刷して、あとから貼ることもできます。</p>
          </div>
        </div>
        <PhotoCropper
          file={file}
          onClose={() => setFile(null)}
          onDone={(photo) => {
            set({ photo });
            setFile(null);
          }}
        />
      </section>

      <section class="ed-sec" id="sec-address" aria-labelledby="h-address">
        <h3 id="h-address">住所・連絡先</h3>
        <div class="grid2">
          <TextField label="郵便番号" value={r.zip} field="zip" onInput={(zip) => set({ zip })} inputMode="numeric" autoComplete="postal-code" placeholder="123-4567" />
          <TextField label="電話番号" value={r.phone} field="phone" onInput={(phone) => set({ phone })} inputMode="tel" type="tel" autoComplete="tel" placeholder="090-1234-5678" />
          <TextField label="現住所" value={r.address} field="address" onInput={(address) => set({ address })} wide autoComplete="street-address" placeholder="東京都○○区○○ 1-2-3 ○○マンション 101 号室" hint="都道府県から。建物名・部屋番号も省略しない。" />
          <TextField label="現住所のふりがな" value={r.addressKana} field="addressKana" onInput={(addressKana) => set({ addressKana })} wide />
          <TextField label="メールアドレス" value={r.email} field="email" onInput={(email) => set({ email })} type="email" inputMode="email" autoComplete="email" wide />
        </div>
        <details class="sub">
          <summary>連絡先（現住所以外に連絡を希望する場合のみ）</summary>
          <div class="grid2">
            <TextField label="連絡先の郵便番号" value={r.cZip} field="cZip" onInput={(cZip) => set({ cZip })} inputMode="numeric" />
            <TextField label="連絡先の電話番号" value={r.cPhone} field="cPhone" onInput={(cPhone) => set({ cPhone })} inputMode="tel" />
            <TextField label="連絡先の住所" value={r.cAddress} field="cAddress" onInput={(cAddress) => set({ cAddress })} wide />
            <TextField label="連絡先のふりがな" value={r.cAddressKana} field="cAddressKana" onInput={(cAddressKana) => set({ cAddressKana })} wide />
            <TextField label="連絡先のメールアドレス" value={r.cEmail} field="cEmail" onInput={(cEmail) => set({ cEmail })} type="email" wide />
          </div>
        </details>
      </section>

      <section class="ed-sec" id="sec-history" aria-labelledby="h-history">
        <h3 id="h-history">学歴</h3>
        <p class="hint">
          中学校卒業から書くのが一般的。「高校」は「高等学校」、「〃」「同上」は使わない。年は「2020」「R2」「平成31」どれでも入力できます。
          <button type="button" class="link-btn" onClick={goHayami} data-testid="to-hayami">
            生年月日から自動で入れる（早見表）
          </button>
        </p>
        <RowsEditor rows={r.edu} onChange={(edu) => set({ edu })} field="edu" label="学歴" placeholder="○○県立○○高等学校 普通科 入学" />
        <h3 class="mt">職歴</h3>
        <p class="hint">会社名は「株式会社」まで正式に。退職は「一身上の都合により退職」。在職中は最後に「現在に至る」。最後の「以上」は自動で入ります。職歴がなければ空のままで「なし」と印刷されます。</p>
        <RowsEditor
          rows={r.work}
          onChange={(work) => set({ work })}
          field="work"
          label="職歴"
          placeholder="株式会社○○ 入社（営業部 配属）"
          quick={[
            { label: '一身上の都合により退職', text: '一身上の都合により退職' },
            { label: '現在に至る', text: '現在に至る' },
          ]}
        />
      </section>

      <section class="ed-sec" id="sec-licenses" aria-labelledby="h-licenses">
        <h3 id="h-licenses">免許・資格</h3>
        <p class="hint">取った順に正式な名前で（例: 普通自動車第一種運転免許 取得 ／ 日商簿記検定試験 2 級 合格）。なければ「特になし」。6 行まで。</p>
        <RowsEditor rows={r.licenses} onChange={(licenses) => set({ licenses })} field="licenses" label="免許・資格" placeholder="普通自動車第一種運転免許 取得" max={12} quick={[{ label: '特になし', text: '特になし' }]} />
      </section>

      <section class="ed-sec" id="sec-motivation" aria-labelledby="h-motivation">
        <h3 id="h-motivation">志望の動機・自己 PR・本人希望</h3>
        <TextArea
          label="志望の動機、特技、好きな学科、アピールポイントなど"
          value={r.motivation}
          field="motivation"
          rows={7}
          onInput={(motivation) => set({ motivation })}
          counter={`${r.motivation.length} 字・約 ${ml} / ${mb.lines} 行`}
          hint={
            <>
              「なぜこの仕事か → なぜこの会社か → 入社後どう生かすか」の順に。誇張はしない。
              <button type="button" class="link-btn" onClick={() => goExamples('motivation')}>
                文例を見る
              </button>
            </>
          }
        />
        <TextArea
          label="本人希望記入欄"
          value={r.wish}
          field="wish"
          rows={4}
          onInput={(wish) => set({ wish })}
          counter={`約 ${wl} / ${BOX.wish.lines} 行`}
          hint={
            <>
              特になければ「貴社の規定に従います。」。
              <button type="button" class="link-btn" onClick={() => set({ wish: r.wish.trim() ? r.wish : '貴社の規定に従います。' })} data-testid="wish-default">
                この 1 行を入れる
              </button>
              <button type="button" class="link-btn" onClick={() => goExamples('wish')}>
                文例を見る
              </button>
            </>
          }
        />
        {r.format === 'jis' && (
          <div class="grid2" data-testid="jis-extra">
            <TextField label="通勤時間" value={r.commute} field="commute" onInput={(commute) => set({ commute })} placeholder="1 時間 10 分" />
            <TextField label="扶養家族数（配偶者を除く）" value={r.dependents} field="dependents" onInput={(dependents) => set({ dependents })} inputMode="numeric" placeholder="0" />
            <Select label="配偶者" value={r.spouse} onChange={(spouse) => set({ spouse })} options={[{ v: '', t: '（空欄）' }, { v: '有', t: '有' }, { v: '無', t: '無' }]} />
            <Select label="配偶者の扶養義務" value={r.spouseSupport} onChange={(spouseSupport) => set({ spouseSupport })} options={[{ v: '', t: '（空欄）' }, { v: '有', t: '有' }, { v: '無', t: '無' }]} />
          </div>
        )}
      </section>
    </div>
  );
}
