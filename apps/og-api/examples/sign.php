<?php
// Kumihan OG の署名付き URL を作る（WordPress などから使う想定）
// 使い方: php examples/sign.php <secret> 'key=og_live_...&title=...'

/** 署名用の正規形: sig 以外の全パラメータを名前順に rawurlencode(名前)=rawurlencode(値) で & 連結 */
function kumihan_og_canonical(array $params): string {
    unset($params['sig']);
    ksort($params, SORT_STRING);
    $parts = [];
    foreach ($params as $k => $v) {
        $parts[] = kumihan_og_encode((string) $k) . '=' . kumihan_og_encode((string) $v);
    }
    return implode('&', $parts);
}

/** JavaScript の encodeURIComponent と同じ結果にする（! ' ( ) * はエンコードしない） */
function kumihan_og_encode(string $s): string {
    return strtr(rawurlencode($s), ['%21' => '!', '%27' => "'", '%28' => '(', '%29' => ')', '%2A' => '*']);
}

function kumihan_og_sign(string $secret, array $params): string {
    $c = kumihan_og_canonical($params);
    $mac = hash_hmac('sha256', $c, $secret, true);
    $sig = substr(rtrim(strtr(base64_encode($mac), '+/', '-_'), '='), 0, 32);
    return $c . '&sig=' . $sig;
}

if (PHP_SAPI === 'cli' && isset($argv) && realpath($argv[0]) === __FILE__) {
    if (count($argv) < 3) {
        fwrite(STDERR, "usage: php examples/sign.php <secret> 'key=...&title=...'\n");
        exit(1);
    }
    parse_str($argv[2], $params);
    echo kumihan_og_sign($argv[1], $params), "\n";
}
