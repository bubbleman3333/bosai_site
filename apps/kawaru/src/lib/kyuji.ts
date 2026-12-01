/**
 * 旧字体⇔新字体（代表的なもの）。常用漢字表で字体が変わった漢字と、人名でよく見る異体字（髙・﨑・邉 など）。
 * 新字体 → 旧字体は、1 つの新字体に旧字体が複数ある場合（弁 → 辨・瓣・辯 など）は最初のものにする。
 */

// 「旧新」の 2 文字ずつ。空白で区切る
const PAIRS = `
亞亜 惡悪 壓圧 圍囲 爲為 醫医 壹壱 稻稲 飮飲 隱隠 營営 榮栄 衞衛 驛駅 謁謁 圓円 鹽塩 緣縁 艷艶 應応 歐欧 毆殴 櫻桜 奧奥 橫横 溫温
假仮 價価 禍禍 畫画 會会 囘回 壞壊 悔悔 懷懐 海海 繪絵 慨慨 槪概 擴拡 殼殻 覺覚 學学 嶽岳 樂楽 勸勧 卷巻 寬寛 歡歓 罐缶 觀観 關関 陷陥 巖巌 顏顔
歸帰 氣気 龜亀 僞偽 戲戯 犧犠 舊旧 據拠 擧挙 虛虚 峽峡 挾挟 狹狭 鄕郷 敎教 曉暁 區区 驅駆 勳勲 薰薫 徑径 惠恵 揭掲 溪渓 經経 繼継 莖茎 螢蛍 輕軽 鷄鶏 藝芸
擊撃 缺欠 儉倹 劍剣 圈圏 檢検 權権 獻献 硏研 縣県 險険 顯顕 驗験 嚴厳 效効 廣広 恆恒 黃黄 鑛鉱 號号 國国 黑黒 穀穀 碎砕 濟済 齋斎 劑剤 册冊 雜雑 參参
慘惨 棧桟 蠶蚕 贊賛 殘残 絲糸 視視 齒歯 兒児 辭辞 濕湿 實実 舍舎 寫写 釋釈 壽寿 收収 臭臭 從従 澁渋 獸獣 縱縦 祝祝 肅粛 處処 暑暑 緖緒 署署 諸諸 敍叙
將将 祥祥 涉渉 燒焼 稱称 證証 奬奨 乘乗 剩剰 壤壌 孃嬢 條条 淨浄 狀状 疊畳 讓譲 釀醸 囑嘱 觸触 寢寝 愼慎 晉晋 眞真 神神 盡尽 圖図 粹粋 醉酔 隨随 髓髄
數数 樞枢 瀨瀬 聲声 靜静 齊斉 攝摂 竊窃 節節 專専 戰戦 淺浅 潛潜 纖繊 踐践 錢銭 禪禅 祖祖 雙双 壯壮 爭争 莊荘 搜捜 插挿 巢巣 曾曽 瘦痩 總総 聰聡 裝装 僧僧
層層 騷騒 增増 憎憎 藏蔵 贈贈 臟臓 卽即 屬属 續続 墮堕 對対 體体 帶帯 滯滞 臺台 瀧滝 擇択 澤沢 單単 嘆嘆 擔担 膽胆 團団 彈弾 斷断 癡痴 遲遅 晝昼 蟲虫
鑄鋳 著著 廳庁 徵徴 聽聴 懲懲 敕勅 鎭鎮 塚塚 遞逓 鐵鉄 轉転 點点 傳伝 都都 黨党 盜盗 燈灯 當当 鬭闘 德徳 獨独 讀読 突突 屆届 難難 貳弐 惱悩 腦脳 霸覇 廢廃
拜拝 梅梅 賣売 麥麦 發発 髮髪 拔抜 繁繁 晚晩 蠻蛮 卑卑 祕秘 碑碑 濱浜 賓賓 頻頻 敏敏 甁瓶 侮侮 福福 拂払 佛仏 竝並 塀塀 餠餅 變変 邊辺 辨弁 瓣弁 辯弁
勉勉 步歩 舖舗 寶宝 襃褒 豐豊 墨墨 沒没 飜翻 每毎 萬万 滿満 免免 麵麺 默黙 彌弥 譯訳 藥薬 與与 豫予 餘余 譽誉 搖揺 樣様 謠謡 來来 賴頼 亂乱 欄欄 覽覧
龍竜 隆隆 虜虜 兩両 獵猟 綠緑 淚涙 壘塁 類類 勵励 禮礼 隸隷 靈霊 齡齢 曆暦 歷歴 戀恋 爐炉 勞労 郞郎 朗朗 廊廊 樓楼 錄録 灣湾
`;
/** 人名でよく見る異体字（旧 → 新の向きだけ使う） */
const VARIANTS = `髙高 﨑崎 嵜崎 邉辺 嶋島 冨富 濵浜 槇槙 檜桧 蘆芦`;

const parse = (src: string): [string, string][] =>
  src
    .trim()
    .split(/\s+/)
    .map((p) => Array.from(p))
    // 旧と新が同じに見えるもの（互換漢字が正規化でつぶれたもの）は除く
    .filter((p) => p.length === 2 && p[0] !== p[1])
    .map((p) => [p[0], p[1]]);

/** [旧, 新] */
export const KYUJI_PAIRS: [string, string][] = parse(PAIRS);
export const VARIANT_PAIRS: [string, string][] = parse(VARIANTS);

const O2N = new Map<string, string>();
const N2O = new Map<string, string>();
for (const [o, n] of KYUJI_PAIRS) {
  if (!O2N.has(o)) O2N.set(o, n);
  if (!N2O.has(n)) N2O.set(n, o);
}
for (const [o, n] of VARIANT_PAIRS) if (!O2N.has(o)) O2N.set(o, n);

export function toShinjitai(text: string): string {
  return Array.from(text, (c) => O2N.get(c) ?? c).join('');
}

export function toKyujitai(text: string): string {
  return Array.from(text, (c) => N2O.get(c) ?? c).join('');
}

/** その文字列の中の旧字体の数 */
export const countKyuji = (text: string) => Array.from(text).filter((c) => O2N.has(c)).length;
