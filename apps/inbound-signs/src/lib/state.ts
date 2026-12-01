import { emptyMenuDoc, isObj, normalizeMenuDoc, str, LIMITS, type Menu, type MenuDoc } from './menu';
import { emptyProfile, normalizeProfile, type ShopProfile } from './profile';
import { defaultSignDoc, MAX_SIGN_DOCS, normalizeSignDoc, templateBlock, type SignDoc } from './signDoc';
import { FOREIGN_LANGS, isLang } from '../i18n/langs';
import { SIGNS } from '../data/signs';

/** 作成画面の設定（QR には載せない） */
export interface Prefs {
  singleQr: boolean; // QR を 1 つにまとめる（既定は自動分割）
}

export interface AppState {
  schema: 2;
  profile: ShopProfile;
  menu: MenuDoc;
  signDocs: SignDoc[];
  draft: SignDoc;
  prefs: Prefs;
}

export const STATE_KEY = 'inbound-signs:state:v2';
export const V1_MENU_KEY = 'inbound-signs:menu:v1';
export const V1_SIGN_KEY = 'inbound-signs:sign:v1';

export function emptyState(): AppState {
  return { schema: 2, profile: emptyProfile(), menu: emptyMenuDoc(), signDocs: [], draft: defaultSignDoc(), prefs: { singleQr: false } };
}

/** どんな入力でも例外を投げず AppState を返す。未知のフィールドは捨てる */
export function normalizeState(input: unknown): AppState {
  try {
    if (!isObj(input) || input.schema !== 2) return emptyState();
    const ids = new Set<string>();
    const signDocs: SignDoc[] = [];
    if (Array.isArray(input.signDocs)) {
      for (const d of input.signDocs) {
        const doc = normalizeSignDoc(d);
        if (!doc || ids.has(doc.id)) continue;
        ids.add(doc.id);
        signDocs.push(doc);
        if (signDocs.length >= MAX_SIGN_DOCS) break;
      }
    }
    return {
      schema: 2,
      profile: normalizeProfile(input.profile),
      menu: normalizeMenuDoc(input.menu) ?? emptyMenuDoc(),
      signDocs,
      draft: normalizeSignDoc(input.draft) ?? defaultSignDoc(),
      prefs: { singleQr: isObj(input.prefs) && input.prefs.singleQr === true },
    };
  } catch {
    return emptyState();
  }
}

/** 第1弾の保存データ（メニューと掲示物設定の 2 キー）を AppState に移す */
export function migrateV1(menuRaw: unknown, signRaw: unknown): AppState {
  const state = emptyState();
  if (isObj(menuRaw)) {
    state.profile.name = str(menuRaw.shop, LIMITS.shop);
    state.profile.nameEn = str(menuRaw.shopEn, LIMITS.shopEn);
    state.menu = normalizeMenuDoc({ items: menuRaw.items }) ?? emptyMenuDoc();
  }
  if (isObj(signRaw)) {
    const signId = typeof signRaw.signId === 'string' && SIGNS.some((s) => s.id === signRaw.signId) ? signRaw.signId : 'no-shoes';
    const varsAll = isObj(signRaw.vars) ? signRaw.vars : {};
    const draft = normalizeSignDoc({
      blocks: [templateBlock(signId, (isObj(varsAll[signId]) ? varsAll[signId] : {}) as Record<string, string>)],
      langs: Array.isArray(signRaw.langs) ? signRaw.langs.filter(isLang) : FOREIGN_LANGS,
      paper: signRaw.paper,
      orientation: signRaw.orient,
    });
    if (draft) state.draft = draft;
  }
  return state;
}

/** 起動時の読み込み。v2 があればそれ、なければ v1 を移行（v1 のキーは消さない） */
export function loadState(get: (key: string) => string | null): AppState {
  const parse = (key: string): unknown => {
    try {
      const raw = get(key);
      return raw === null ? undefined : JSON.parse(raw);
    } catch {
      return undefined;
    }
  };
  const v2 = parse(STATE_KEY);
  if (v2 !== undefined) return normalizeState(v2);
  const m = parse(V1_MENU_KEY);
  const s = parse(V1_SIGN_KEY);
  if (m === undefined && s === undefined) return emptyState();
  return migrateV1(m, s);
}

/** QR に載せるメニュー（店名つき） */
export function shareMenu(state: Pick<AppState, 'profile' | 'menu'>): Menu {
  return { shop: state.profile.name, shopEn: state.profile.nameEn, ...state.menu };
}
