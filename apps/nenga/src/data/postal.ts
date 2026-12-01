/**
 * 年賀はがきの販売・年賀状の引受（受付）と、元日に届く差し出しの目安。
 * 日本郵便の発表にもとづき、年ごとに設定する。確認できていない年は null（画面には「要確認」と出す）。
 */
export type PostalYear = {
  /** 年賀状の年（2027 年用 → 2027） */
  year: number;
  saleStart: string | null;
  saleEnd: string | null;
  acceptStart: string | null;
  /** 元日に届けるための差し出しの目安（この日までに投函） */
  ganjitsuBy: string | null;
  /** 年賀はがき 1 枚の料金（円） */
  price: number | null;
  priceNote: string;
  source: string;
};

export const POSTAL: PostalYear[] = [
  {
    year: 2027,
    saleStart: '2026-11-02',
    saleEnd: '2027-01-15',
    acceptStart: '2026-12-20',
    ganjitsuBy: '2026-12-27',
    price: 85,
    priceNote: '無地・インクジェット紙（寄付金付きやイラスト入りは料金が異なります）',
    source: '日本郵便「2027（令和9）年用年賀はがき等の発行概要」（2026 年 8 月 31 日発表）',
  },
];

export function postalFor(year: number): PostalYear {
  return (
    POSTAL.find((p) => p.year === year) ?? {
      year,
      saleStart: null,
      saleEnd: null,
      acceptStart: null,
      ganjitsuBy: null,
      price: null,
      priceNote: '',
      source: '日本郵便の発表（この年の値は未設定のため要確認）',
    }
  );
}
