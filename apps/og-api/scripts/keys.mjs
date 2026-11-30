// 管理用 CLI: API キーの発行・一覧・無効化・プラン変更（課金導入までの手動運用用）
// ストア（SQLite）を直接操作する。DATA_DIR でデータの場所を指定（既定 ./.data）。
//
//   npm run keys -- create --plan pro --email a@example.com
//   npm run keys -- list
//   npm run keys -- disable <id>
//   npm run keys -- enable <id>
//   npm run keys -- set-plan <id> hobby
import { join, resolve } from 'node:path';
import { loadConfig } from '../src/config.ts';
import { createKey, getById, listKeys, maskEmail, updateById } from '../src/core/keys.ts';
import { DEFAULT_PLANS } from '../src/core/store/plans.ts';
import { appRoot } from '../src/node/paths.ts';
import { SqliteKV } from '../src/node/sqlite-kv.ts';

const PLANS = Object.keys(DEFAULT_PLANS).filter((p) => p !== 'demo');

function usage(msg) {
  if (msg) console.error(`エラー: ${msg}\n`);
  console.error(`使い方:
  npm run keys -- create --plan <${PLANS.join('|')}> [--email <メール>]
  npm run keys -- list
  npm run keys -- disable <id>
  npm run keys -- enable <id>
  npm run keys -- set-plan <id> <${PLANS.join('|')}>`);
  process.exit(1);
}

function opt(args, name) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
}

const [cmd, ...args] = process.argv.slice(2);
const config = loadConfig(process.env);
const file = process.env.KEYS_DB ?? join(resolve(appRoot(), config.dataDir), 'kumihan-og.sqlite');
const kv = new SqliteKV(file);

try {
  switch (cmd) {
    case 'create': {
      const plan = opt(args, 'plan') ?? 'free';
      if (!PLANS.includes(plan)) usage(`plan は ${PLANS.join(' / ')} のいずれかです`);
      const email = opt(args, 'email');
      const issued = await createKey(kv, { plan, email, now: Date.now() });
      if (!issued) usage('このメールアドレスのキーは発行済みです');
      console.log(JSON.stringify({ id: issued.rec.id, plan, key: issued.key, secret: issued.secret }, null, 2));
      console.error('※ キーと secret はこの 1 回だけ表示されます。');
      break;
    }
    case 'list': {
      const rows = await listKeys(kv);
      if (!rows.length) console.log('(キーはありません)');
      for (const r of rows) {
        console.log([r.id.padEnd(16), r.plan.padEnd(9), r.active ? 'active  ' : 'disabled', (maskEmail(r.email) ?? '-').padEnd(24), r.createdAt ?? '-'].join('  '));
      }
      break;
    }
    case 'disable':
    case 'enable': {
      const id = args[0];
      if (!id) usage('id を指定してください');
      const r = await updateById(kv, id, { active: cmd === 'enable' });
      if (!r) usage(`id ${id} のキーはありません`);
      console.log(`${id} を${cmd === 'enable' ? '有効' : '無効'}にしました`);
      break;
    }
    case 'set-plan': {
      const [id, plan] = args;
      if (!id || !PLANS.includes(plan)) usage('id とプランを指定してください');
      if (!(await getById(kv, id))) usage(`id ${id} のキーはありません`);
      await updateById(kv, id, { plan });
      console.log(`${id} のプランを ${plan} にしました`);
      break;
    }
    default:
      usage(cmd ? `不明なコマンド: ${cmd}` : undefined);
  }
} finally {
  kv.close();
}
