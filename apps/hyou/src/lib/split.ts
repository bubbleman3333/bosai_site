/**
 * 住所の分割（都道府県・市区町村・それ以降）と、氏名の分割（姓・名）。
 * 辞書を持たずに規則で分けるので、迷う形は「要確認」として返す。
 */

export const PREFS = [
  '北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県', '茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県',
  '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県', '三重県', '滋賀県', '京都府', '大阪府', '兵庫県',
  '奈良県', '和歌山県', '鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県', '福岡県', '佐賀県', '長崎県',
  '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県',
];

/** 「市」「町」「村」「区」を名前の中に含む市区町村（先に照合する） */
const SPECIAL_CITIES = [
  '四日市市', '廿日市市', '野々市市', '大町市', '十日町市', '東村山市', '武蔵村山市', '羽村市', '大村市', '田村市', '上市町', '大町町', '余市町',
  '下市町', '玉村町', '大和郡山市', '蒲郡市', '小郡市', '市川三郷町', '八丈町', '三宅村', '小笠原村', '御蔵島村', '青ヶ島村', '利島村',
];

/** 政令指定都市（「〇〇市〇〇区」まで市区町村にする） */
const DESIGNATED = [
  '札幌市', '仙台市', 'さいたま市', '千葉市', '横浜市', '川崎市', '相模原市', '新潟市', '静岡市', '浜松市', '名古屋市', '京都市', '大阪市', '堺市',
  '神戸市', '岡山市', '広島市', '北九州市', '福岡市', '熊本市',
];

export type AddressParts = { zip: string; pref: string; city: string; rest: string; uncertain: boolean };

const norm = (s: string) => s.replace(/　/g, ' ').trim();

/** 住所を〒・都道府県・市区町村・それ以降に分ける */
export function splitAddress(input: string): AddressParts {
  let s = norm(input);
  let zip = '';
  const zm = /^〒?\s*([0-9０-９]{3})[-－ー‐―]?([0-9０-９]{4})\s*/.exec(s);
  if (zm) {
    zip = `${zm[1]}-${zm[2]}`.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
    s = s.slice(zm[0].length).trim();
  }
  let pref = '';
  for (const p of PREFS) {
    if (s.startsWith(p)) {
      pref = p;
      break;
    }
  }
  let rest = pref ? s.slice(pref.length).trim() : s;
  let city = '';
  let uncertain = !pref;
  // 政令指定都市＋区
  const des = DESIGNATED.find((c) => rest.startsWith(c));
  if (des) {
    const m = /^(.+?区)/.exec(rest.slice(des.length));
    city = des + (m ? m[1] : '');
  } else {
    const sp = SPECIAL_CITIES.filter((c) => rest.startsWith(c)).sort((a, b) => b.length - a.length)[0];
    if (sp) {
      city = sp;
    } else {
      const m = /^(.{1,6}?郡.{1,6}?[町村])|^(.{1,6}?[市区町村])/.exec(rest);
      if (m) city = m[0];
      else uncertain = true;
    }
  }
  rest = rest.slice(city.length).trim();
  if (!city) uncertain = true;
  return { zip, pref, city, rest, uncertain };
}

/** よくある名字（2 文字以上）。長いものから照合する。辞書に無い名字はスペースの位置か文字数で分ける */
const SURNAMES = (
  '佐藤 鈴木 高橋 田中 伊藤 渡辺 渡部 山本 中村 小林 加藤 吉田 山田 佐々木 山口 松本 井上 木村 林 斎藤 斉藤 齋藤 清水 山崎 森 池田 橋本 阿部 石川 山下 中島 石井 小川 前田 岡田 長谷川 藤田 後藤 近藤 村上 遠藤 青木 坂本 斉木 福田 太田 西村 藤井 金子 岡本 藤原 中野 三浦 原田 中川 松田 竹内 小野 田村 中山 和田 石田 森田 上田 原 内田 柴田 酒井 宮崎 横山 高木 安藤 宮本 大野 小島 谷口 今井 工藤 高田 増田 丸山 杉山 村田 大塚 新井 小山 平野 藤本 河野 上野 野口 武田 松井 千葉 岩崎 菅原 木下 久保 佐野 野村 松尾 市川 菊地 菊池 杉本 古川 大西 島田 水野 桜井 高野 渡邊 吉川 山内 西田 飯田 菅野 中西 小松 北村 安田 五十嵐 川口 平田 関 中田 久保田 服部 東 岩田 土屋 川崎 福島 本田 辻 樋口 秋山 田口 永井 山中 中沢 中澤 小池 川上 松下 大石 浅野 荒木 大橋 熊谷 松浦 星野 野田 平井 吉村 小西 西川 片山 大久保 早川 堀 黒田 内藤 吉岡 菅 栗原 竹田 宮田 小田 松岡 望月 堀内 須藤 富田 川村 青山 今村 尾崎 坂口 北川 松村 本間 大谷 柏木 広瀬 廣瀬 武藤 森本 吉野 永田 荒井 宮下 上原 片岡 野崎 堀田 小倉 杉浦 西山 森下 根本 宇野 浜田 濱田 飯塚 小池 大川 岡 奥村 河合 落合 稲垣 白石 坂井 若林 横田 森川 鎌田 大島 福井 宮内 篠原 西 細川 石原 坂田 野中 安井 岩本 前川 秋元 植田 植木 関口 長田 長尾 北野 松原 加納 大森 中尾 竹中 寺田 桑原 矢野 小森 三上 奥田 大竹 井口 原口 二宮 一ノ瀬 一瀬 長島 長嶋 長野 西本 梅田 新田 立花 島 志村 森山 宮原 金田 石塚 小沢 小澤 江口 川島 三宅 有馬 赤松 中谷 宮川 藤川 藤村 高山 細谷 小泉 松永 内山 塚本 平山 小原 南 上村 窪田 古田 青柳 大山 宮沢 宮澤 伊東 金井 黒川 西尾 吉原 川田 大木 相馬 冨田 富岡 安達 足立 浅井 天野 新谷 有田 飯島 生田 池上 石黒 石山 今西 岩井 上杉 臼井 江藤 及川 大城 大平 大村 岡崎 岡村 奥山 小田切 小野寺 金城 神田 岸 岸本 北原 草野 楠 久米 栗田 小坂 児玉 小谷 小玉 駒井 近藤 斎木 坂下 坂元 桜田 笹川 笹本 沢田 澤田 塩田 篠田 柴崎 島村 下田 白井 新村 杉田 鈴村 関根 高井 高瀬 高松 高村 滝沢 瀧澤 竹本 田島 田代 田辺 田渕 玉井 千田 津田 土田 堤 角田 手塚 寺島 土井 徳永 豊田 中井 中嶋 中原 中本 那須 成田 西岡 西野 西原 根岸 野上 萩原 橋口 長谷部 畑中 服部 花田 馬場 浜野 林田 原 春山 樋口 日野 平松 広田 福本 藤岡 藤崎 藤沢 藤野 古谷 星 細田 堀江 本多 前原 牧野 増井 町田 松山 丸田 三木 水谷 溝口 三田 宮城 宮野 三好 向井 村井 村松 室田 目黒 本橋 森井 守屋 八木 矢島 安原 柳田 矢部 山岸 山川 山根 山村 横井 吉井 吉沢 吉澤 米田 若松 和泉 渡 綿貫 比嘉 宮里 玉城 大城 新垣 知念 上原 島袋 仲村 照屋 東海林 勅使河原 小鳥遊 長谷 日下部 曽我部 宇佐美 阿久津 五味 佐久間 佐伯 佐竹 佐川 佐田 佐山 小笠原 大和田 大河内 小山田 小田島 小野田 長谷山 早坂 波多野 御手洗 武者小路'
).split(/\s+/);
const SURNAME_SET = new Set(SURNAMES);

export type NameParts = { family: string; given: string; uncertain: boolean };

/** 氏名を姓と名に分ける。空白（半角・全角）があればそこで。無ければ名字の一覧と文字数で推定 */
export function splitName(input: string): NameParts {
  const s = input.replace(/　/g, ' ').trim();
  if (!s) return { family: '', given: '', uncertain: false };
  const sp = s.split(/\s+/);
  if (sp.length >= 2) return { family: sp[0], given: sp.slice(1).join(' '), uncertain: false };
  // ローマ字・カタカナの「・」区切り
  const dot = s.split(/[・･]/);
  if (dot.length === 2 && dot[0] && dot[1]) return { family: dot[0], given: dot[1], uncertain: false };
  const chars = [...s];
  const isKanji = /^[\p{Script=Han}々ヶヵ]+[\p{Script=Han}々ぁ-んァ-ヶー]*$/u.test(s);
  if (!isKanji) return { family: s, given: '', uncertain: true };
  // 名字の一覧（長い順）
  for (let len = Math.min(4, chars.length - 1); len >= 1; len--) {
    const head = chars.slice(0, len).join('');
    if (SURNAME_SET.has(head)) return { family: head, given: chars.slice(len).join(''), uncertain: false };
  }
  // 一覧に無い: 2 文字目までを姓に（3 文字なら 2+1 か 1+2 か迷うので要確認）
  if (chars.length === 2) return { family: chars[0], given: chars[1], uncertain: true };
  const famLen = chars.length >= 5 ? 3 : 2;
  return { family: chars.slice(0, famLen).join(''), given: chars.slice(famLen).join(''), uncertain: true };
}
