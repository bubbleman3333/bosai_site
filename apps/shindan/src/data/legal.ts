import type { LegalPage } from '../lib/route.ts';

/** 法務ページ（日本語のみ）の見出しとメタ情報 */
export const LEGAL_PAGES: Record<LegalPage, { title: string; description: string }> = {
  about: {
    title: '運営者情報',
    description: '推し活いきもの診断の運営者情報・お問い合わせ先・クレジット。',
  },
  terms: {
    title: '利用規約',
    description: '推し活いきもの診断の利用規約。',
  },
  privacy: {
    title: 'プライバシーポリシー',
    description: '推し活いきもの診断のプライバシーポリシー（端末に保存する情報・外部送信について）。',
  },
};

/** 制定日・改定日（公開時に書き換える） */
export const LEGAL_DATE = '【公開日】';
