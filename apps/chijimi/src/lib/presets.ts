/**
 * 用途別のプリセット。選ぶとサイズ・切り抜き・形式・目標サイズをまとめて設定する。
 * 数値は各サービスの案内や一般的な目安をもとにしたもの（仕様は変わることがあるので「目安」と表示する）。
 */
import type { OutFormat } from './format.ts';
import { cmToPx, type Resize } from './size.ts';

export type PresetGroup = 'sns' | 'ec' | 'blog' | 'print' | 'web';

export const GROUP_LABEL: Record<PresetGroup, string> = {
  sns: 'SNS',
  ec: 'フリマ・ネットショップ',
  blog: 'ブログ・Web',
  print: '証明写真・印刷（cm・dpi）',
  web: 'ファイルサイズ',
};

export type Preset = {
  id: string;
  group: PresetGroup;
  label: string;
  /** 補足（目安・注意） */
  note: string;
  resize?: Partial<Resize>;
  /** 切り抜きの比率（'none' で切り抜かない） */
  crop?: string;
  format?: OutFormat;
  quality?: number;
  /** 目標のファイルサイズ（KB）。null で目標なし */
  targetKB?: number | null;
};

const box = (width: number, height: number, fit: Resize['fit'] = 'cover'): Partial<Resize> => ({ mode: 'box', width, height, fit, noEnlarge: false });
const long = (n: number): Partial<Resize> => ({ mode: 'long', long: n, noEnlarge: true });
const print = (printW: number, printH: number, dpi = 350): Partial<Resize> => ({ mode: 'print', printW, printH, dpi });

export const PRESETS: Preset[] = [
  // SNS
  { id: 'insta-square', group: 'sns', label: 'Instagram 正方形 1080×1080', note: 'フィード投稿の正方形。', resize: box(1080, 1080), crop: 'none', format: 'jpeg', quality: 85, targetKB: null },
  { id: 'insta-portrait', group: 'sns', label: 'Instagram 縦長 1080×1350（4:5）', note: 'フィードでいちばん大きく表示される縦長。', resize: box(1080, 1350), format: 'jpeg', quality: 85, targetKB: null },
  { id: 'insta-story', group: 'sns', label: 'ストーリーズ・リール 1080×1920（9:16）', note: 'Instagram・TikTok・YouTube ショートの縦長全画面。', resize: box(1080, 1920), format: 'jpeg', quality: 85, targetKB: null },
  { id: 'x-post', group: 'sns', label: 'X（Twitter）投稿 1600×900（16:9）', note: 'タイムラインで切れにくい横長。', resize: box(1600, 900), format: 'jpeg', quality: 85, targetKB: null },
  { id: 'x-header', group: 'sns', label: 'X ヘッダー 1500×500（3:1）', note: 'プロフィールのヘッダー画像。', resize: box(1500, 500), format: 'jpeg', quality: 85, targetKB: null },
  { id: 'icon', group: 'sns', label: 'アイコン 400×400（正方形）', note: 'X・LINE・Discord などのプロフィール画像。丸く切り抜かれることがあります。', resize: box(400, 400), format: 'png', targetKB: null },
  { id: 'youtube-thumb', group: 'sns', label: 'YouTube サムネイル 1280×720', note: '2MB 以下が目安です。', resize: box(1280, 720), format: 'jpeg', quality: 85, targetKB: 2000 },
  { id: 'line', group: 'sns', label: 'LINE で送る（長辺 1920）', note: '大きすぎる写真を軽くしてから送ります。', resize: long(1920), crop: 'none', format: 'jpeg', quality: 80, targetKB: null },
  // EC
  { id: 'mercari', group: 'ec', label: 'メルカリ 1080×1080（正方形）', note: '一覧で正方形に表示されるため、正方形にそろえると見栄えがよくなります。', resize: box(1080, 1080), format: 'jpeg', quality: 85, targetKB: null },
  { id: 'rakuma', group: 'ec', label: 'ラクマ・PayPay フリマ 1080×1080', note: '正方形で一覧に表示されます。', resize: box(1080, 1080), format: 'jpeg', quality: 85, targetKB: null },
  { id: 'amazon', group: 'ec', label: 'Amazon 商品画像（長辺 2000・白背景）', note: '長辺 1,000px 以上でズームが使えるのが目安。透過は白背景にします。', resize: long(2000), crop: 'none', format: 'jpeg', quality: 90, targetKB: null },
  { id: 'shop', group: 'ec', label: 'ネットショップ商品画像 1200×1200', note: 'BASE・STORES・Shopify などの正方形の商品画像。', resize: box(1200, 1200), format: 'jpeg', quality: 85, targetKB: null },
  // ブログ
  { id: 'ogp', group: 'blog', label: 'アイキャッチ・OGP 1200×630', note: 'SNS でシェアされたときの画像の定番サイズ。', resize: box(1200, 630), format: 'jpeg', quality: 82, targetKB: 300 },
  { id: 'note', group: 'blog', label: 'note 見出し画像 1280×670', note: 'note の記事の見出し画像。', resize: box(1280, 670), format: 'jpeg', quality: 82, targetKB: null },
  { id: 'blog-body', group: 'blog', label: 'ブログ本文（幅 1200・WebP）', note: '表示を速くするため、幅をそろえて WebP にします。', resize: { mode: 'width', width: 1200, noEnlarge: true }, crop: 'none', format: 'webp', quality: 80, targetKB: null },
  { id: 'wallpaper', group: 'blog', label: 'フル HD 1920×1080', note: 'パソコンの壁紙・スライド用。', resize: box(1920, 1080), format: 'jpeg', quality: 88, targetKB: null },
  // 印刷
  { id: 'id-3x4', group: 'print', label: '証明写真 縦 4×横 3cm（履歴書）', note: '履歴書・エントリーシートの定番。350dpi で 413×551px。', resize: print(3, 4), format: 'jpeg', quality: 92, targetKB: null },
  { id: 'id-35x45', group: 'print', label: 'パスポート・マイナンバー 縦 4.5×横 3.5cm', note: '350dpi で 482×620px。申請の規格（顔の大きさ・背景など）は各窓口の案内を確認してください。', resize: print(3.5, 4.5), format: 'jpeg', quality: 92, targetKB: null },
  { id: 'id-24x3', group: 'print', label: '運転免許など 縦 3×横 2.4cm', note: '350dpi で 331×413px。', resize: print(2.4, 3), format: 'jpeg', quality: 92, targetKB: null },
  { id: 'id-web', group: 'print', label: 'Web 提出用の証明写真 450×600px', note: 'Web エントリー・オンライン申請で多い縦 4：横 3。容量の上限がある場合は目標サイズも指定してください。', resize: box(450, 600), format: 'jpeg', quality: 90, targetKB: null },
  { id: 'l-print', group: 'print', label: 'L 判 8.9×12.7cm', note: '写真プリントの標準サイズ（縦向き）。', resize: print(8.9, 12.7), format: 'jpeg', quality: 92, targetKB: null },
  { id: 'postcard', group: 'print', label: 'はがき 10×14.8cm', note: '年賀状・ポストカード（縦向き）。', resize: print(10, 14.8), format: 'jpeg', quality: 92, targetKB: null },
  { id: 'a4', group: 'print', label: 'A4 21×29.7cm（300dpi）', note: '縦向き。300dpi で 2480×3508px。', resize: print(21, 29.7, 300), format: 'jpeg', quality: 90, targetKB: null },
  // ファイルサイズ
  { id: 'kb-100', group: 'web', label: '100KB 以下', note: '画質を自動で調整し、足りなければ縮小します。', resize: { mode: 'none' }, crop: 'none', format: 'jpeg', targetKB: 100 },
  { id: 'kb-200', group: 'web', label: '200KB 以下', note: '応募フォームなどの容量制限に。', resize: { mode: 'none' }, crop: 'none', format: 'jpeg', targetKB: 200 },
  { id: 'kb-500', group: 'web', label: '500KB 以下', note: 'メール添付や Web フォームに。', resize: { mode: 'none' }, crop: 'none', format: 'jpeg', targetKB: 500 },
  { id: 'mb-1', group: 'web', label: '1MB 以下', note: '画質を保ちつつ軽くします。', resize: { mode: 'none' }, crop: 'none', format: 'jpeg', targetKB: 1000 },
  { id: 'mb-2', group: 'web', label: '2MB 以下', note: '多くの Web サービスのアップロード上限に。', resize: { mode: 'none' }, crop: 'none', format: 'jpeg', targetKB: 2000 },
];

export function findPreset(id: string | null | undefined): Preset | undefined {
  return PRESETS.find((p) => p.id === id);
}

/** プリセットの出力ピクセル数（表示用）。印刷は cm と dpi から */
export function presetPixels(p: Preset): string {
  const r = p.resize;
  if (!r) return '';
  if (r.mode === 'print' && r.printW && r.printH) return `${cmToPx(r.printW, r.dpi ?? 350)}×${cmToPx(r.printH, r.dpi ?? 350)}px`;
  if (r.mode === 'box') return `${r.width}×${r.height}px`;
  if (r.mode === 'long') return `長辺 ${r.long}px`;
  if (r.mode === 'width') return `幅 ${r.width}px`;
  return '';
}

/** 切り抜きの比率の選択肢 */
export const CROP_RATIOS: Array<{ id: string; label: string }> = [
  { id: 'none', label: '切り抜かない' },
  { id: '1:1', label: '1:1 正方形' },
  { id: '4:3', label: '4:3 横' },
  { id: '3:4', label: '3:4 縦（証明写真）' },
  { id: '16:9', label: '16:9 横' },
  { id: '9:16', label: '9:16 縦' },
  { id: '3:2', label: '3:2 横' },
  { id: '2:3', label: '2:3 縦' },
  { id: '4:5', label: '4:5 縦（Instagram）' },
  { id: '1.91:1', label: '1.91:1 横（OGP）' },
  { id: 'custom', label: '自由に指定' },
];

export const DPI_CHOICES = [72, 150, 300, 350, 400, 600];
