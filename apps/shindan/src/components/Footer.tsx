import { SITE_NAME } from '../data/site';

export function Footer() {
  return (
    <footer class="site-footer">
      <p>娯楽目的のコンテンツです。性格や適性を判定するものではありません。</p>
      <p>回答は端末の中だけに保存され、外部には送信されません。</p>
      <p>
        いきものイラスト: <a href="https://github.com/jdecked/twemoji" rel="noopener" target="_blank">Twemoji</a> ©
        Twitter, Inc and other contributors（
        <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener" target="_blank">CC-BY 4.0</a>）
      </p>
      <p>© {SITE_NAME}</p>
    </footer>
  );
}
