"""公開直前の dist に GoatCounter の計測タグを入れ、各ツールのプライバシーポリシーを書き換える。

使い方: python3 .github/scripts/inject_analytics.py dist <ツールのディレクトリ名...>
- 指定したディレクトリ（dist/<name>/）の .html すべての </head> の前に計測タグを入れる。
- dist/<name>/privacy/index.html の「アクセス解析」の説明を GoatCounter を使う旨に書き換える。
- 送るのはページの表示の情報だけで、入力内容は送らない（計測タグは入力に触れない）。
"""
import pathlib
import re
import sys

ENDPOINT = 'https://dougubako.goatcounter.com/count'
# URL の ? や # の後ろ（入力内容を入れるツールがある）は送らず、ページの場所だけを数える
TAG = (
    '<script>window.goatcounter={path:function(){return location.pathname}}</script>'
    f'<script data-goatcounter="{ENDPOINT}" async src="https://gc.zgo.at/count.js"></script>'
)

POLICY = (
    '本サービスは、どのページがどれだけ見られているかを知るため、アクセス解析ツール GoatCounter'
    '（<a href="https://www.goatcounter.com/" rel="noopener">https://www.goatcounter.com/</a>）を使っています。'
    '送られるのは、表示したページの URL、参照元のページ、画面の大きさ、ブラウザの種類・言語などで、'
    'Cookie は使わず、本サービスに入力した内容は送りません。'
    'IP アドレスなどは個人を特定しない形で集計されます（詳しくは GoatCounter のプライバシーポリシーをご覧ください）。'
)
# 各ツールの「アクセス解析は使っていない」という文の書き方の違い
OLD = re.compile(
    r'本サービスは、?現在、?アクセス解析ツールを(?:使用|利用|使って)していません。'
    r'|本サービスは現在、アクセス解析ツールを使っていません。'
    r'|現在、(?:本サービスは)?アクセス解析ツールを?(?:は)?(?:使用|利用)していません。'
    r'|現在、アクセス解析ツールは使っていません。'
    r'|アクセス解析ツールは使用していません。'
    r'|(?:<span class="fill">【計測ツールを使わない場合】</span>)?本サービスはアクセス解析ツールを使用していません。'
)
# 広告と一緒に書いている文は、広告の部分を残す
OLD_WITH_ADS = '現在、本サービスはアクセス解析ツールや広告配信を利用していません。'


def main() -> None:
    root = pathlib.Path(sys.argv[1])
    names = sys.argv[2:]
    tagged = policy = 0
    missed: list[str] = []
    for name in names:
        base = root / name
        if not base.is_dir():
            missed.append(f'{name}(no dir)')
            continue
        for f in base.rglob('*.html'):
            s = f.read_text(encoding='utf-8')
            if 'data-goatcounter' in s or '</head>' not in s:
                continue
            # Tedori の Chrome 拡張のプライバシーポリシー（拡張についての文書）には入れない
            if name == 'tedori' and f.name == 'privacy.html':
                continue
            s = s.replace('</head>', TAG + '</head>', 1)
            if (f.parent.name == 'privacy' and f.name == 'index.html') or f.name == 'privacy.html':
                s2 = s.replace(OLD_WITH_ADS, POLICY + '広告配信は現在利用していません。')
                s2 = s2.replace('現在、本サイトはアクセス解析ツール・広告・Cookie を利用していません。',
                                POLICY + '広告と Cookie は現在利用していません。')
                s2 = s2.replace('アクセス解析・広告・Cookie は使っていません。', '広告・Cookie は使っていません。')
                s2 = s2.replace('本サービスはアクセス解析ツール・広告・外部のフォントを使用しておらず、ページを開いても運営者以外のサーバーへの通信は発生しません。',
                                POLICY + '広告・外部のフォントは使用していません。')
                s2 = OLD.sub(POLICY, s2, count=1)
                if s2 == s:
                    # 決まった文がないときは「アクセス解析」の見出しの直後、なければ </main> の前に入れる
                    m = re.search(r'(<h2[^>]*>[^<]*アクセス解析[^<]*</h2>)', s)
                    if m:
                        s2 = s.replace(m.group(1), m.group(1) + f'<p>{POLICY}</p>', 1)
                    elif '</main>' in s:
                        s2 = s.replace('</main>', f'<h2>アクセス解析</h2><p>{POLICY}</p></main>', 1)
                    else:
                        missed.append(str(f))
                if s2 != s:
                    policy += 1
                s = s2
            f.write_text(s, encoding='utf-8')
            tagged += 1
    print(f'GoatCounter: tagged {tagged} pages, updated {policy} privacy pages')
    if missed:
        print('privacy not updated:', *missed, sep='\n  ')


if __name__ == '__main__':
    main()
