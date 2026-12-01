import { RATES, SOURCES } from '../core/config.ts';
import { Src } from './ui.tsx';

/** 計算の前提と出典 */
export function Basis() {
  return (
    <details class="basis" id="basis">
      <summary>計算の前提と出典</summary>
      <ul>
        <li>
          <b>割増率（法律の最低）</b>: 時間外 {RATES.ot}%、月 60 時間を超える時間外 {RATES.ot60}%、深夜（22〜5 時）{RATES.night}%、法定休日 {RATES.hol}%。組み合わせは足し算（時間外＋深夜 50%、60 時間超＋深夜 75%、休日＋深夜 60%）。
          <span class="src">
            出典: <Src s={SOURCES.warimashi} />
          </span>
        </li>
        <li>
          <b>法定労働時間</b>: 1 日 8 時間・1 週 40 時間。これを超えた分を時間外（法定外残業）、所定を超えて法定の時間以内の分を法定内残業として分けます。
          <span class="src">
            出典: <Src s={SOURCES.roudoujikan} />
          </span>
        </li>
        <li>
          <b>単価</b>:（月給 − 除く手当）÷ 月平均所定労働時間。月平均所定労働時間 =（365 − 年間休日）× 1 日の所定労働時間 ÷ 12。円未満は項目ごとに四捨五入。
        </li>
        <li>
          <b>有給休暇</b>: 6 か月で 10 日から 6 年 6 か月以上で 20 日（比例付与は週の日数・年の日数ごとの表）。時効 2 年。10 日以上付与された人は 1 年に 5 日。
          <span class="src">
            出典: <Src s={SOURCES.yuukyuu} />・<Src s={SOURCES.yuukyuu5} />
          </span>
        </li>
        <li>
          <b>時間外労働の上限</b>: 原則 月 45・年 360 時間、特別条項でも年 720 時間・時間外＋休日 月 100 時間未満・2〜6 か月平均 80 時間以内・45 時間超は年 6 回まで。
          <span class="src">
            出典: <Src s={SOURCES.jougen} />
          </span>
        </li>
        <li>
          <b>扱わないもの</b>: 変形労働時間制・フレックスタイム制・裁量労働などのみなし労働時間制、固定残業代（みなし残業）の精算、会社独自の手当。都道府県の最低賃金の額は内蔵していません（入力式）。
        </li>
      </ul>
      <p>表示する時間・金額は、入力した内容と一般的な考え方にもとづく目安で、法律上の判断や助言ではありません。最終的には会社の規程・労働基準監督署・専門家に確認してください。入力した内容は外部に送信しません。</p>
    </details>
  );
}
