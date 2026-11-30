import { defineConfig } from 'wxt';
import preact from '@preact/preset-vite';

// https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: 'src',
  imports: false,
  vite: () => ({
    plugins: [preact()],
  }),
  manifest: {
    name: 'Tedori — フリマ手取り計算',
    short_name: 'Tedori',
    description:
      'フリマの販売価格から、手数料・送料を引いた手取りと利益をすぐ計算。メルカリ／ラクマ／Yahoo!フリマ対応（非公式）。',
    permissions: ['storage', 'contextMenus'],
    action: {
      default_title: 'Tedori — 手取りを計算',
    },
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
  },
});
