import { normalizeUrl, parseLatLng, SNS, type Forms, type Kind, type SnsService, type WifiAuth } from '../lib/payload.ts';
import { Check, Field, Segmented, Select } from './ui.tsx';

type Props<K extends Kind> = { form: Forms[K]; set: (patch: Partial<Forms[K]>) => void };

function UrlForm({ form, set }: Props<'url'>) {
  const v = form.url.trim();
  let error: string | undefined;
  if (v && /\s/.test(v)) error = 'URL に空白が含まれています。';
  else if (v) {
    try {
      new URL(normalizeUrl(v));
    } catch {
      error = 'URL の形式が正しくありません。';
    }
  }
  const http = /^http:\/\//i.test(v);
  return (
    <div class="form-grid">
      <Field
        id="f-url"
        wide
        label="URL"
        value={form.url}
        type="url"
        inputMode="url"
        placeholder="https://example.com"
        onInput={(url) => set({ url })}
        error={error}
        hint={http ? 'http:// のページは、読み取ったスマホで「安全ではない」と表示されることがあります。' : '「https://」は省略できます（自動で補います）。'}
      />
    </div>
  );
}

function TextForm({ form, set }: Props<'text'>) {
  return (
    <div class="form-grid">
      <Field id="f-text" wide multiline rows={5} label="テキスト" value={form.text} placeholder="QR コードに入れる文章" onInput={(text) => set({ text })} hint="改行もそのまま入ります。日本語は 1 文字 3 バイトとして数えます。" />
    </div>
  );
}

const WIFI_AUTH: { id: WifiAuth; label: string }[] = [
  { id: 'WPA', label: 'WPA/WPA2/WPA3' },
  { id: 'WEP', label: 'WEP' },
  { id: 'nopass', label: 'なし（パスワードなし）' },
];

function WifiForm({ form, set }: Props<'wifi'>) {
  return (
    <div class="form-grid">
      <Field id="f-ssid" label="ネットワーク名（SSID）" required value={form.ssid} placeholder="例: Shop-Guest" onInput={(ssid) => set({ ssid })} hint="大文字・小文字も区別されます。" />
      <Select id="f-auth" label="暗号化方式" value={form.auth} options={WIFI_AUTH} onChange={(auth) => set({ auth })} />
      {form.auth !== 'nopass' && <Field id="f-pass" label="パスワード" value={form.password} type="text" placeholder="ルーターのラベルなどに書かれたキー" onInput={(password) => set({ password })} hint="記号（; , : \ &quot;）も自動でエスケープします。" />}
      <Check label="非表示のネットワーク（ステルス SSID）" checked={form.hidden} onChange={(hidden) => set({ hidden })} />
    </div>
  );
}

function VcardForm({ form, set }: Props<'vcard'>) {
  return (
    <div class="form-grid">
      <Segmented
        label="形式"
        value={form.format}
        options={[
          { id: 'vcard', label: 'vCard（推奨）' },
          { id: 'mecard', label: 'MECARD（小さい）' },
        ]}
        onChange={(format) => set({ format })}
      />
      <Field id="f-last" label="姓" value={form.lastName} placeholder="山田" autoComplete="family-name" onInput={(lastName) => set({ lastName })} />
      <Field id="f-first" label="名" value={form.firstName} placeholder="太郎" autoComplete="given-name" onInput={(firstName) => set({ firstName })} />
      <Field id="f-lastkana" label="せい（ふりがな）" value={form.lastKana} placeholder="やまだ" onInput={(lastKana) => set({ lastKana })} />
      <Field id="f-firstkana" label="めい（ふりがな）" value={form.firstKana} placeholder="たろう" onInput={(firstKana) => set({ firstKana })} />
      <Field id="f-org" label="会社・団体名" value={form.org} placeholder="株式会社サンプル" autoComplete="organization" onInput={(org) => set({ org })} />
      <Field id="f-dept" label="部署" value={form.dept} placeholder="営業部" onInput={(dept) => set({ dept })} />
      <Field id="f-title" label="役職" value={form.title} placeholder="課長" onInput={(title) => set({ title })} />
      <Field id="f-mobile" label="携帯電話" type="tel" inputMode="tel" value={form.mobile} placeholder="090-1234-5678" onInput={(mobile) => set({ mobile })} />
      <Field id="f-phone" label="電話（会社）" type="tel" inputMode="tel" value={form.phone} placeholder="03-1234-5678" onInput={(phone) => set({ phone })} />
      {form.format === 'vcard' && <Field id="f-fax" label="FAX" type="tel" inputMode="tel" value={form.fax} onInput={(fax) => set({ fax })} />}
      <Field id="f-email" label="メールアドレス" type="email" inputMode="email" value={form.email} placeholder="taro@example.com" onInput={(email) => set({ email })} />
      <Field id="f-web" label="Web サイト" type="url" inputMode="url" value={form.url} placeholder="https://example.com" onInput={(url) => set({ url })} />
      <Field id="f-postal" label="郵便番号" inputMode="numeric" value={form.postal} placeholder="100-0001" onInput={(postal) => set({ postal })} />
      <Field id="f-address" wide label="住所" value={form.address} placeholder="東京都千代田区千代田 1-1" onInput={(address) => set({ address })} />
      <Field id="f-note" wide multiline rows={2} label="メモ" value={form.note} onInput={(note) => set({ note })} />
    </div>
  );
}

function EmailForm({ form, set }: Props<'email'>) {
  const bad = form.to.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.to.trim());
  return (
    <div class="form-grid">
      <Field id="f-to" wide label="宛先" type="email" inputMode="email" required value={form.to} placeholder="info@example.com" onInput={(to) => set({ to })} error={bad ? 'メールアドレスの形式を確認してください。' : undefined} />
      <Field id="f-subject" wide label="件名" value={form.subject} placeholder="お問い合わせ" onInput={(subject) => set({ subject })} />
      <Field id="f-body" wide multiline rows={3} label="本文" value={form.body} onInput={(body) => set({ body })} hint="読み取るとメールアプリが開き、宛先・件名・本文が入った状態になります。" />
    </div>
  );
}

function TelForm({ form, set }: Props<'tel'>) {
  return (
    <div class="form-grid">
      <Field id="f-tel" wide label="電話番号" type="tel" inputMode="tel" required value={form.tel} placeholder="03-1234-5678" onInput={(tel) => set({ tel })} hint="ハイフンや空白は自動で取り除きます。海外からかける番号は +81 から入力します。" />
    </div>
  );
}

function SmsForm({ form, set }: Props<'sms'>) {
  return (
    <div class="form-grid">
      <Field id="f-smstel" wide label="送信先の電話番号" type="tel" inputMode="tel" required value={form.tel} placeholder="090-1234-5678" onInput={(tel) => set({ tel })} />
      <Field id="f-smsbody" wide multiline rows={3} label="メッセージ" value={form.body} onInput={(body) => set({ body })} />
    </div>
  );
}

function GeoForm({ form, set }: Props<'geo'>) {
  const bad = form.mode === 'latlng' && (form.lat || form.lng) && !parseLatLng(form.lat, form.lng);
  return (
    <div class="form-grid">
      <Segmented
        label="場所の指定"
        value={form.mode}
        options={[
          { id: 'address', label: '住所・名前で' },
          { id: 'latlng', label: '緯度経度で' },
        ]}
        onChange={(mode) => set({ mode })}
      />
      {form.mode === 'address' ? (
        <Field id="f-geoaddr" wide label="住所・施設名" value={form.address} placeholder="東京都千代田区丸の内 1-9-1" onInput={(address) => set({ address })} />
      ) : (
        <>
          <Field id="f-lat" label="緯度" inputMode="decimal" value={form.lat} placeholder="35.68123" onInput={(lat) => set({ lat })} hint="「35.68, 139.76」をまとめて貼り付けても OK。" error={bad ? '緯度は -90〜90、経度は -180〜180 の数字で入力してください。' : undefined} />
          <Field id="f-lng" label="経度" inputMode="decimal" value={form.lng} placeholder="139.76712" onInput={(lng) => set({ lng })} />
        </>
      )}
      <Select
        id="f-geofmt"
        label="形式"
        value={form.format}
        options={[
          { id: 'google', label: 'Google マップのリンク（iPhone・Android）' },
          { id: 'geo', label: 'geo: 形式（Android の地図アプリ）' },
        ]}
        onChange={(format) => set({ format })}
      />
    </div>
  );
}

function EventForm({ form, set }: Props<'event'>) {
  const type = form.allDay ? 'date' : 'datetime-local';
  const conv = (v: string) => (form.allDay ? v.slice(0, 10) : v.length === 10 ? `${v}T10:00` : v);
  return (
    <div class="form-grid">
      <Field id="f-evtitle" wide label="予定の名前" required value={form.title} placeholder="新商品説明会" onInput={(title) => set({ title })} />
      <Check label="終日" checked={form.allDay} onChange={(allDay) => set({ allDay, start: allDay ? form.start.slice(0, 10) : form.start ? `${form.start.slice(0, 10)}T10:00` : '', end: allDay ? form.end.slice(0, 10) : '' })} />
      <Field id="f-evstart" label="開始" type={type} required value={conv(form.start)} onInput={(start) => set({ start })} />
      <Field id="f-evend" label="終了" type={type} value={conv(form.end)} onInput={(end) => set({ end })} error={form.end && form.start && form.end < form.start ? '終了が開始より前になっています（終了は入りません）。' : undefined} />
      <Field id="f-evloc" wide label="場所" value={form.location} placeholder="〇〇ホール 3F" onInput={(location) => set({ location })} />
      <Field id="f-evdesc" wide multiline rows={2} label="説明" value={form.description} onInput={(description) => set({ description })} />
    </div>
  );
}

function SnsForm({ form, set }: Props<'sns'>) {
  const meta = SNS.find((s) => s.id === form.service) ?? SNS[0];
  return (
    <div class="form-grid">
      <Select<SnsService> id="f-sns" label="サービス" value={form.service} options={SNS.map((s) => ({ id: s.id, label: s.label }))} onChange={(service) => set({ service })} />
      <Field id="f-snsid" label={form.service === 'line-url' ? '招待 URL' : 'ID・ユーザー名'} value={form.id} placeholder={meta.placeholder} onInput={(id) => set({ id })} hint={meta.hint} />
    </div>
  );
}

export function KindForm(props: { kind: Kind; forms: Forms; set: <K extends Kind>(kind: K, patch: Partial<Forms[K]>) => void }) {
  const { kind, forms } = props;
  switch (kind) {
    case 'url':
      return <UrlForm form={forms.url} set={(p) => props.set('url', p)} />;
    case 'text':
      return <TextForm form={forms.text} set={(p) => props.set('text', p)} />;
    case 'wifi':
      return <WifiForm form={forms.wifi} set={(p) => props.set('wifi', p)} />;
    case 'vcard':
      return <VcardForm form={forms.vcard} set={(p) => props.set('vcard', p)} />;
    case 'email':
      return <EmailForm form={forms.email} set={(p) => props.set('email', p)} />;
    case 'tel':
      return <TelForm form={forms.tel} set={(p) => props.set('tel', p)} />;
    case 'sms':
      return <SmsForm form={forms.sms} set={(p) => props.set('sms', p)} />;
    case 'geo':
      return <GeoForm form={forms.geo} set={(p) => props.set('geo', p)} />;
    case 'event':
      return <EventForm form={forms.event} set={(p) => props.set('event', p)} />;
    case 'sns':
      return <SnsForm form={forms.sns} set={(p) => props.set('sns', p)} />;
  }
}
