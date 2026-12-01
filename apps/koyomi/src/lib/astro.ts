/**
 * 旧暦（天保暦の方式による太陰太陽暦）と二十四節気の天文計算。
 * - 朔（新月）の時刻: J. Meeus『Astronomical Algorithms』第 49 章（主要項＋惑星摂動 14 項。誤差は数十秒）
 * - 太陽の視黄経: 同 第 25 章の式（誤差 0.01° 前後 = 15 分前後）
 * 日付は日本標準時（UTC+9）で区切る。
 *
 * 画面では、この計算で作って検証した表（src/data/kyureki.ts）を使う。
 * tests/astro.test.ts で「計算 = 表」「既知の日付（旧正月・中秋・春分・秋分）と一致」
 * 「朔・中気の時刻が日付の境目（0 時）から十分に離れている（誤差で日付が変わらない）」を確かめる。
 */
import { toSerial } from './date.ts';

const RAD = Math.PI / 180;
const sin = (deg: number) => Math.sin(deg * RAD);
const norm = (deg: number) => ((deg % 360) + 360) % 360;

/** ΔT（TT − UT）。2020 年代は約 69〜70 秒 */
const DELTA_T_DAYS = 69.5 / 86400;
/** 1970-01-01 0:00 UT のユリウス日 */
const JD_UNIX = 2440587.5;
const JST = 9 / 24;

/** k 番目の朔（k=0 が 2000 年 1 月 6 日ごろ）のユリウス日（TT） */
export function newMoonJDE(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.00000015 * T3 + 0.00000000073 * T4;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  const M = 2.5534 + 29.1053567 * k - 0.0000014 * T2 - 0.00000011 * T3;
  const Mp = 201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4;
  const F = 160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4;
  const Om = 124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3;
  jde +=
    -0.4072 * sin(Mp) +
    0.17241 * E * sin(M) +
    0.01608 * sin(2 * Mp) +
    0.01039 * sin(2 * F) +
    0.00739 * E * sin(Mp - M) -
    0.00514 * E * sin(Mp + M) +
    0.00208 * E * E * sin(2 * M) -
    0.00111 * sin(Mp - 2 * F) -
    0.00057 * sin(Mp + 2 * F) +
    0.00056 * E * sin(2 * Mp + M) -
    0.00042 * sin(3 * Mp) +
    0.00042 * E * sin(M + 2 * F) +
    0.00038 * E * sin(M - 2 * F) -
    0.00024 * E * sin(2 * Mp - M) -
    0.00017 * sin(Om) -
    0.00007 * sin(Mp + 2 * M) +
    0.00004 * sin(2 * Mp - 2 * F) +
    0.00004 * sin(3 * M) +
    0.00003 * sin(Mp + M - 2 * F) +
    0.00003 * sin(2 * Mp + 2 * F) -
    0.00003 * sin(Mp + M + 2 * F) +
    0.00003 * sin(Mp - M + 2 * F) -
    0.00002 * sin(Mp - M - 2 * F) -
    0.00002 * sin(3 * Mp + M) +
    0.00002 * sin(4 * Mp);
  const A = [
    [0.000325, 299.77 + 0.107408 * k - 0.009173 * T2],
    [0.000165, 251.88 + 0.016321 * k],
    [0.000164, 251.83 + 26.651886 * k],
    [0.000126, 349.42 + 36.412478 * k],
    [0.00011, 84.66 + 18.206239 * k],
    [0.000062, 141.74 + 53.303771 * k],
    [0.00006, 207.14 + 2.453732 * k],
    [0.000056, 154.84 + 7.30686 * k],
    [0.000047, 34.52 + 27.261239 * k],
    [0.000042, 207.19 + 0.121824 * k],
    [0.00004, 291.34 + 1.844379 * k],
    [0.000037, 161.72 + 24.198154 * k],
    [0.000035, 239.56 + 25.513099 * k],
    [0.000023, 331.55 + 3.592518 * k],
  ];
  for (const [c, a] of A) jde += c * sin(a);
  return jde;
}

/** 太陽の視黄経（度） */
export function sunLongitude(jde: number): number {
  const T = (jde - 2451545) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
  const Om = 125.04 - 1934.136 * T;
  return norm(L0 + C - 0.00569 - 0.00478 * sin(Om));
}

/** 太陽の視黄経が lon 度になる時刻（TT のユリウス日）。around の前後 ±20 日で探す */
export function solarTermJDE(lon: number, around: number): number {
  let t = around;
  for (let i = 0; i < 50; i++) {
    let diff = lon - sunLongitude(t);
    diff = ((diff + 540) % 360) - 180;
    if (Math.abs(diff) < 1e-7) break;
    t += diff / 0.9856;
  }
  return t;
}

/** TT のユリウス日 → 日本時間の「日の通し番号（serial）」と、その日の 0 時からの時間（時） */
export function jdeToJst(jde: number): { serial: number; hours: number } {
  const jstDays = jde - DELTA_T_DAYS - JD_UNIX + JST;
  const serial = Math.floor(jstDays);
  return { serial, hours: (jstDays - serial) * 24 };
}

/** 二十四節気（黄経 15° ごと。0°=春分） */
export const SEKKI = [
  '春分', '清明', '穀雨', '立夏', '小満', '芒種', '夏至', '小暑', '大暑', '立秋', '処暑', '白露',
  '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至', '小寒', '大寒', '立春', '雨水', '啓蟄',
] as const;

export type SekkiDay = { serial: number; name: string; lon: number; hours: number };

/** その年（1/1〜12/31、日本時間）の二十四節気 */
export function sekkiOfYear(y: number): SekkiDay[] {
  const out: SekkiDay[] = [];
  // 小寒（285°）は 1 月 5 日ごろ。そこから 15° ずつ
  const start = 2440587.5 + toSerial(y, 1, 1) - JST + DELTA_T_DAYS;
  for (let i = 0; i < 24; i++) {
    const lon = (285 + i * 15) % 360;
    const jde = solarTermJDE(lon, start + 5 + i * 15.2);
    const { serial, hours } = jdeToJst(jde);
    out.push({ serial, name: SEKKI[lon / 15], lon, hours });
  }
  return out;
}

export type LunarMonth = {
  /** 月の 1 日（朔の日、日本時間） */
  start: number;
  /** 朔の時刻（その日の何時か。検証用） */
  hours: number;
  month: number;
  leap: boolean;
};

/**
 * from〜to（serial）を含む旧暦の月の一覧。
 * 月の番号は「その月に含まれる中気」で決める（雨水=1 月、春分=2 月 … 冬至=11 月、大寒=12 月）。中気を含まない月は閏月（前の月と同じ番号）。
 */
export function lunarMonths(from: number, to: number): LunarMonth[] {
  // 朔を from の 2 か月前から to の 1 か月後まで集める
  const jdFrom = JD_UNIX + from;
  let k = Math.floor((jdFrom - 2451550.09766) / 29.530588861) - 2;
  const moons: { serial: number; hours: number }[] = [];
  for (;;) {
    const j = jdeToJst(newMoonJDE(k));
    moons.push(j);
    if (j.serial > to + 31) break;
    k++;
  }
  // 中気（黄経が 30° の倍数）の日
  const chuki: { serial: number; lon: number }[] = [];
  const y0 = new Date((moons[0].serial - 40) * 86400000).getUTCFullYear();
  const y1 = new Date((moons[moons.length - 1].serial + 40) * 86400000).getUTCFullYear();
  for (let y = y0; y <= y1; y++) for (const s of sekkiOfYear(y)) if (s.lon % 30 === 0) chuki.push({ serial: s.serial, lon: s.lon });

  const out: LunarMonth[] = [];
  for (let i = 0; i < moons.length - 1; i++) {
    const a = moons[i].serial;
    const b = moons[i + 1].serial;
    const c = chuki.find((x) => x.serial >= a && x.serial < b);
    let month: number;
    let leap = false;
    if (c) month = ((c.lon / 30 + 1) % 12) + 1;
    else {
      const prev = out[out.length - 1];
      month = prev ? prev.month : 0;
      leap = true;
    }
    out.push({ start: a, hours: moons[i].hours, month, leap });
  }
  // 先頭が閏で前が無い場合は使わない
  return out.filter((m) => m.month > 0 && m.start + 31 > from && m.start <= to);
}
