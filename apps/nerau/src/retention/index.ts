/** main から 1 行読み込むだけで「もっと便利に」の欄と Service Worker が動く */
import { RETENTION } from './config.ts';
import { mountRetention } from './mount.ts';

mountRetention(RETENTION, { base: import.meta.env.BASE_URL, email: import.meta.env.VITE_CONTACT_EMAIL ?? '' });
