import { inflateSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { detectDelimiter, MAX_BATCH, parseBatch, parseCsv, SAMPLE_CSV } from '../src/lib/csv.ts';
import { bytesToText, decodeImageData } from '../src/lib/decode.ts';
import { iconDataUrl, logoHref } from '../src/lib/icons.ts';
import { checkUrl, parseContent, splitFields, splitUrl } from '../src/lib/parse.ts';
import { cellBox, LAYOUTS, makePdf, pageCount, rgbaToRgb, type Layout } from '../src/lib/pdf.ts';
import { crc32, insertPhys, readDpi } from '../src/lib/png.ts';
import { eccForLogo, isFinder, makeMatrix, MAX_BYTES, QrTooLongError, type Matrix } from '../src/lib/qr.ts';
import { buildScene, contrastRatio, DEFAULT_DESIGN, designWarnings, estimateTextWidth, prepare, roundRectPath, sceneToSvg, type Design } from '../src/lib/render.ts';
import { addHistory, MAX_HISTORY, storableDesign, type HistoryItem } from '../src/lib/storage.ts';
import { makeZip, readZip, safeFileName } from '../src/lib/zip.ts';

/** マトリクスをそのまま白黒の画像にする（描画ライブラリを通さない検証用） */
function rasterize(m: Matrix, cell = 4, margin = 4) {
  const W = (m.size + margin * 2) * cell;
  const data = new Uint8ClampedArray(W * W * 4).fill(255);
  for (let r = 0; r < m.size; r++)
    for (let c = 0; c < m.size; c++)
      if (m.dark[r * m.size + c])
        for (let y = 0; y < cell; y++)
          for (let x = 0; x < cell; x++) {
            const i = (((r + margin) * cell + y) * W + (c + margin) * cell + x) * 4;
            data[i] = data[i + 1] = data[i + 2] = 0;
          }
  return { data, width: W, height: W };
}

describe('QR の生成とデコード（往復）', () => {
  const samples = [
    'https://example.com/',
    '0123456789',
    'HELLO WORLD $%*+-./:',
    'こんにちは、世界！🍣 絵文字も',
    'WIFI:T:WPA;S:カフェ;P:p\\;w;;',
    'BEGIN:VCARD\nVERSION:3.0\nN:山田;太郎;;;\nFN:山田 太郎\nEND:VCARD',
  ];
  for (const s of samples) {
    test(`往復: ${s.slice(0, 20)}`, () => {
      for (const ecc of ['L', 'M', 'Q', 'H'] as const) {
        const m = makeMatrix(s, ecc);
        expect(decodeImageData(rasterize(m))?.text).toBe(s);
      }
    });
  }
  test('数字だけ・英大文字だけは小さいモードになる（同じ長さの小文字より小さい）', () => {
    expect(makeMatrix('1'.repeat(100), 'M').version).toBeLessThan(makeMatrix('a'.repeat(100), 'M').version);
    expect(makeMatrix('A'.repeat(100), 'M').version).toBeLessThan(makeMatrix('a'.repeat(100), 'M').version);
  });
  test('サイズとバージョン', () => {
    const m = makeMatrix('a', 'L');
    expect(m.size).toBe(21);
    expect(m.version).toBe(1);
    expect(isFinder(21, 0, 0)).toBe(true);
    expect(isFinder(21, 10, 10)).toBe(false);
    expect(isFinder(21, 20, 0)).toBe(true);
    expect(isFinder(21, 20, 20)).toBe(false);
  });
  test('長すぎると QrTooLongError', () => {
    expect(() => makeMatrix('a'.repeat(MAX_BYTES.H + 1), 'H')).toThrow(QrTooLongError);
    expect(makeMatrix('a'.repeat(MAX_BYTES.L), 'L').version).toBe(40);
  });
  test('ロゴの大きさに合わせて誤り訂正レベルを上げる（下げはしない）', () => {
    expect(eccForLogo('M', null)).toBe('M');
    expect(eccForLogo('L', 0.15)).toBe('M');
    expect(eccForLogo('M', 0.22)).toBe('Q');
    expect(eccForLogo('M', 0.3)).toBe('H');
    expect(eccForLogo('H', 0.15)).toBe('H');
  });
  test('バイト列の文字コード判定（UTF-8 / Shift_JIS）', () => {
    expect(bytesToText(new TextEncoder().encode('日本語'))).toBe('日本語');
    expect(bytesToText([0x93, 0xfa, 0x96, 0x7b])).toBe('日本');
  });
});

describe('デザイン（シーン・SVG）', () => {
  const m = makeMatrix('https://example.com', 'M');
  test('余白と大きさ', () => {
    const s = buildScene(m, DEFAULT_DESIGN, 1);
    expect(s.width).toBe(m.size + 8);
    expect(s.height).toBe(s.width);
    const s2 = buildScene(m, { ...DEFAULT_DESIGN, margin: 0 }, 1);
    expect(s2.width).toBe(m.size);
  });
  test('ラベル・枠で縦に伸びる', () => {
    const s = buildScene(m, { ...DEFAULT_DESIGN, label: 'スマホで読み取ってください' }, 1);
    expect(s.height).toBeGreaterThan(s.width);
    expect(s.label?.text).toBe('スマホで読み取ってください');
    const b = buildScene(m, { ...DEFAULT_DESIGN, frame: 'band', frameColor: '#123456', label: 'SCAN' }, 1);
    expect(b.rects[0].fill).toBe('#123456');
    expect(b.label?.fill).toBe('#ffffff'); // 帯の上は背景色の文字
    const border = buildScene(m, { ...DEFAULT_DESIGN, frame: 'border' }, 1);
    expect(border.rects.some((r) => r.stroke)).toBe(true);
  });
  test('長いラベルは縮める', () => {
    const short = buildScene(m, { ...DEFAULT_DESIGN, label: 'A' }, 1).label!.size;
    const long = buildScene(m, { ...DEFAULT_DESIGN, label: 'とても長いラベルの文字列がここに入りますよとても長い' }, 1).label!.size;
    expect(long).toBeLessThan(short);
    expect(estimateTextWidth('あa', 10)).toBeCloseTo(15.8);
  });
  test('ロゴの下のドットを消す', () => {
    const plain = buildScene(m, DEFAULT_DESIGN, 1);
    const logo = buildScene(m, { ...DEFAULT_DESIGN, logo: 'icon:wifi', logoSize: 0.25 }, 1);
    expect(logo.logo).not.toBeNull();
    expect(logo.paths[0].d.length).toBeLessThan(plain.paths[0].d.length);
    const keep = buildScene(m, { ...DEFAULT_DESIGN, logo: 'icon:wifi', logoClear: false }, 1);
    expect(keep.logo?.plate).not.toBeNull();
  });
  test('ドットの形ごとにパスが変わる', () => {
    const ds = new Set(['square', 'rounded', 'dots', 'diamond', 'vbar', 'hbar'].map((dot) => buildScene(m, { ...DEFAULT_DESIGN, dot: dot as Design['dot'] }, 1).paths[0].d));
    expect(ds.size).toBe(6);
  });
  test('SVG に色・ロゴ・ラベルが入り、特殊文字はエスケープ', () => {
    const d: Design = { ...DEFAULT_DESIGN, fg: '#ff0000', label: 'A&B <x>', logo: 'icon:pin' };
    const { scene } = prepare('x', d, 1);
    const svg = sceneToSvg(scene, { px: 300, logoHref: logoHref(d.logo, d.fg) });
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="300"/);
    expect(svg).toContain('fill="#ff0000"');
    expect(svg).toContain('A&amp;B &lt;x&gt;');
    expect(svg).toContain('<image');
    expect(svg).toContain('data:image/svg+xml;base64,');
  });
  test('透明背景なら背景の四角を描かない', () => {
    const s = buildScene(m, { ...DEFAULT_DESIGN, transparent: true }, 1);
    expect(s.rects.length).toBe(0);
  });
  test('角丸パス', () => {
    expect(roundRectPath(0, 0, 10, 10, [0, 0, 0, 0])).toBe('M0 0H10V10H0V0Z');
    expect(roundRectPath(0, 0, 10, 10, [5, 5, 5, 5])).toContain('A5 5 0 0 1');
  });
  test('ロゴありは誤り訂正を上げたと知らせる', () => {
    expect(prepare('x', { ...DEFAULT_DESIGN, logo: 'icon:wifi', logoSize: 0.3 }, 1)).toMatchObject({ ecc: 'H', raised: true });
    expect(prepare('x', DEFAULT_DESIGN, 1)).toMatchObject({ ecc: 'M', raised: false });
  });
  test('内蔵アイコンの data URL', () => {
    expect(iconDataUrl('wifi', '#000000')).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(logoHref(null, '#000')).toBeNull();
    expect(logoHref('data:image/png;base64,AAA', '#000')).toBe('data:image/png;base64,AAA');
  });
});

describe('色のコントラストと警告', () => {
  test('コントラスト比', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrastRatio('#fff', '#fff')).toBeCloseTo(1);
  });
  test('低コントラスト・反転・透明・狭い余白・大きいロゴ', () => {
    const w = (d: Partial<Design>) => designWarnings({ ...DEFAULT_DESIGN, ...d }).map((x) => x.level + ':' + x.message.slice(0, 10));
    expect(w({})).toEqual([]);
    expect(w({ fg: '#dddddd' })[0]).toMatch(/^danger:前景と背景のコン/);
    expect(w({ fg: '#888888' })[0]).toMatch(/^warn:/);
    expect(w({ fg: '#ffffff', bg: '#000000' }).join()).toContain('前景が背景より明');
    expect(w({ transparent: true }).join()).toContain('背景を透明に');
    expect(w({ margin: 1 }).join()).toContain('余白');
    expect(w({ logo: 'icon:wifi', logoSize: 0.3 }).join()).toContain('ロゴが大きめ');
    expect(w({ eyeColor: '#eeeeee' }).join()).toContain('角（位置検出');
  });
});

describe('読み取り結果の解釈', () => {
  test('URL の安全確認', () => {
    expect(checkUrl('https://example.com/')[0].level).toBe('ok');
    expect(checkUrl('http://example.com/').map((c) => c.level)).toContain('warn');
    expect(checkUrl('https://192.168.0.1/').map((c) => c.message).join()).toContain('IP アドレス');
    expect(checkUrl('https://xn--pple-43d.com/').map((c) => c.level)).toContain('danger');
    expect(checkUrl('https://bank.example@evil.test/').map((c) => c.message).join()).toContain('@');
    expect(checkUrl('https://bit.ly/abc').map((c) => c.message).join()).toContain('短縮 URL');
    expect(checkUrl('https://example.com/app.apk').map((c) => c.level)).toContain('danger');
    expect(checkUrl('javascript:alert(1)')[0].message).toContain('開けません');
  });
  test('URL の分割（ドメインを強調表示）', () => {
    expect(splitUrl('https://www.example.com/path?q=1')).toEqual({ before: 'https://', host: 'www.example.com', after: '/path?q=1' });
  });
  test('種類の判定', () => {
    expect(parseContent('https://example.com').type).toBe('url');
    expect(parseContent('www.example.com').type).toBe('url');
    expect(parseContent('tel:0312345678')).toEqual({ type: 'tel', tel: '0312345678' });
    expect(parseContent('MATMSG:TO:a@b.jp;SUB:件名;BODY:本文;;')).toEqual({ type: 'email', to: 'a@b.jp', subject: '件名', body: '本文' });
    expect(parseContent('ただの文章 https://example.com を含む').type).toBe('text');
    expect(parseContent('javascript:alert(1)')).toMatchObject({ type: 'url', checks: [{ level: 'danger' }] });
    expect(parseContent('wifi:T:nopass;S:Free;;')).toMatchObject({ type: 'wifi', ssid: 'Free', auth: 'nopass' });
  });
  test('フィールドの分解（エスケープ・ダブルクォート）', () => {
    expect(splitFields('T:WPA;S:a\\;b;P:"12345678";;')).toEqual([
      ['T', 'WPA'],
      ['S', 'a;b'],
      ['P', '12345678'],
    ]);
  });
});

describe('CSV', () => {
  test('引用符・改行・エスケープ・BOM', () => {
    expect(parseCsv('﻿a,"b,c","d""e"\r\n"複数\n行",f\n')).toEqual([
      ['a', 'b,c', 'd"e'],
      ['複数\n行', 'f'],
    ]);
  });
  test('区切り文字の自動判定', () => {
    expect(detectDelimiter('a\tb\tc')).toBe('\t');
    expect(detectDelimiter('a,b')).toBe(',');
    expect(detectDelimiter('a;b')).toBe(';');
    expect(detectDelimiter('"a,b"\tc')).toBe('\t');
    expect(parseCsv('x\ty\n1\t2')).toEqual([
      ['x', 'y'],
      ['1', '2'],
    ]);
  });
  test('見出し行を読み飛ばして列を対応づける', () => {
    const r = parseBatch('ラベル,URL\nA 店,https://a.example\nB 店,https://b.example');
    expect(r.header).toBe(true);
    expect(r.items).toEqual([
      { content: 'https://a.example', label: 'A 店', file: '', line: 2 },
      { content: 'https://b.example', label: 'B 店', file: '', line: 3 },
    ]);
  });
  test('見出しなし・空行・内容が空の行', () => {
    const r = parseBatch('https://a.example,A\n\n,ラベルだけ\nhttps://b.example');
    expect(r.header).toBe(false);
    expect(r.items.map((i) => i.content)).toEqual(['https://a.example', 'https://b.example']);
    expect(r.items[0].label).toBe('A');
    expect(r.skipped).toBe(1);
  });
  test('サンプルは 4 件（Wi-Fi の ; を含む行も 1 件）', () => {
    const r = parseBatch(SAMPLE_CSV);
    expect(r.items).toHaveLength(4);
    expect(r.items[2].content).toBe('WIFI:T:WPA;S:Guest;P:welcome123;;');
    expect(r.items[2].file).toBe('wifi');
  });
  test('上限を超えた分は切り捨て', () => {
    const r = parseBatch(Array.from({ length: MAX_BATCH + 5 }, (_, i) => `item${i}`).join('\n'));
    expect(r.items).toHaveLength(MAX_BATCH);
    expect(r.truncated).toBe(true);
  });
});

describe('ZIP・PNG・PDF', () => {
  test('CRC32', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
  test('ZIP を作って読める（日本語ファイル名）', () => {
    const files = [
      { name: 'メニュー.png', data: new Uint8Array([1, 2, 3]) },
      { name: 'b.svg', data: new TextEncoder().encode('<svg/>') },
    ];
    const z = makeZip(files);
    expect([...z.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const back = readZip(z);
    expect(back.map((f) => f.name)).toEqual(['メニュー.png', 'b.svg']);
    expect([...back[0].data]).toEqual([1, 2, 3]);
    expect(back.every((f) => f.crcOk)).toBe(true);
  });
  test('ファイル名の安全化と重複', () => {
    const used = new Set<string>();
    expect(safeFileName('a/b:c', used, 'png')).toBe('a_b_c.png');
    expect(safeFileName('a/b:c', used, 'png')).toBe('a_b_c-2.png');
    expect(safeFileName('', used, 'png')).toBe('qr.png');
    expect(safeFileName('..secret', used, 'png')).toBe('_secret.png');
  });
  test('PNG に dpi を書き込む', () => {
    // 最小の PNG（1×1）
    const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
    expect(readDpi(png)).toBeNull();
    const out = insertPhys(png, 350);
    expect(readDpi(out)).toBe(350);
    expect(readDpi(insertPhys(out, 600))).toBe(600);
    expect(out.length).toBe(png.length + 21);
  });
  test('A4 のレイアウト', () => {
    const l: Layout = { cols: 3, rows: 4, marginMm: 12, gapMm: 6, cutLines: true };
    const b0 = cellBox(l, 0);
    expect(b0.x).toBe(12);
    expect(b0.w).toBeCloseTo((210 - 24 - 12) / 3);
    expect(cellBox(l, 12)).toEqual(b0); // 次のページの 1 つ目
    expect(pageCount(13, l)).toBe(2);
    expect(pageCount(0, l)).toBe(1);
    expect(LAYOUTS.map((x) => x.cols * x.rows)).toEqual([1, 2, 4, 6, 12, 20, 24, 40]);
  });
  test('PDF の構造（ページ数・画像の共有・中身の画像が戻せる）', async () => {
    const w = 4;
    const h = 2;
    const rgb = rgbaToRgb(new Uint8ClampedArray(Array.from({ length: w * h }, (_, i) => [i * 10, 0, 0, 255]).flat()));
    const img = { width: w, height: h, rgb };
    const l: Layout = { cols: 2, rows: 2, marginMm: 10, gapMm: 5, cutLines: true };
    const pdf = await makePdf([img, img, img, img, img], l, 'テスト');
    const text = new TextDecoder('latin1').decode(pdf);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('/Count 2');
    expect(text.match(/\/Subtype \/Image/g)).toHaveLength(1); // 同じ画像は 1 回だけ
    expect(text.match(/\/Im0 Do/g)).toHaveLength(5);
    expect(text).toContain('[3 3] 0 d'); // 切り取り線
    // xref のオフセットが正しい
    const xref = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(xref, xref + 4)).toBe('xref');
    const offs = [...text.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    for (const [i, o] of offs.entries()) expect(text.slice(o).startsWith(`${i + 1} 0 obj`)).toBe(true);
    // 画像を取り出して展開すると元の RGB
    const s = text.indexOf('stream\n', text.indexOf('/Subtype /Image')) + 7;
    const len = Number(/\/Length (\d+)/.exec(text.slice(text.indexOf('/Subtype /Image')))![1]);
    expect([...inflateSync(pdf.slice(s, s + len))]).toEqual([...rgb]);
  });
  test('RGBA → RGB（透明は白）', () => {
    expect([...rgbaToRgb(new Uint8ClampedArray([0, 0, 0, 0, 10, 20, 30, 255]))]).toEqual([255, 255, 255, 10, 20, 30]);
  });
});

describe('履歴', () => {
  const base = { kind: 'url' as const, form: {}, summary: '', design: DEFAULT_DESIGN };
  test('同じ中身は先頭に移動して 1 件にまとめる', () => {
    let h: HistoryItem[] = [];
    h = addHistory(h, { ...base, payload: 'a' }, 1);
    h = addHistory(h, { ...base, payload: 'b' }, 2);
    h = addHistory(h, { ...base, payload: 'a' }, 3);
    expect(h.map((x) => x.payload)).toEqual(['a', 'b']);
    expect(h[0].at).toBe(3);
  });
  test('上限を超えたら古いものから消える（ピン留めは残る）', () => {
    let h: HistoryItem[] = [];
    h = addHistory(h, { ...base, payload: 'pinned' }, 0);
    h = h.map((x) => ({ ...x, pinned: true }));
    for (let i = 0; i < MAX_HISTORY + 10; i++) h = addHistory(h, { ...base, payload: `p${i}` }, i + 1);
    expect(h).toHaveLength(MAX_HISTORY);
    expect(h.some((x) => x.payload === 'pinned')).toBe(true);
    expect(h.some((x) => x.payload === 'p0')).toBe(false);
  });
  test('大きいロゴ画像は保存しない', () => {
    expect(storableDesign({ ...DEFAULT_DESIGN, logo: 'data:image/png;base64,' + 'A'.repeat(300_000) }).logo).toBeNull();
    expect(storableDesign({ ...DEFAULT_DESIGN, logo: 'icon:wifi' }).logo).toBe('icon:wifi');
  });
});
