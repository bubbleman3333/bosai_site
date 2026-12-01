/** 読み上げ（Web Speech API。端末の音声を使い、外部には送らない） */
import { speechText } from './core/markup.ts';

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

/** アルファベット・数字・記号だけなら英語、日本語をふくめば日本語 */
export const langOf = (s: string) => (/[぀-ヿ㐀-鿿]/.test(s) ? 'ja-JP' : /[A-Za-z]/.test(s) ? 'en-US' : 'ja-JP');

export function speak(text: string, rate = 1): boolean {
  if (!canSpeak()) return false;
  const t = speechText(text).trim();
  if (!t) return false;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t);
    u.lang = langOf(t);
    u.rate = rate;
    const v = speechSynthesis.getVoices().find((x) => x.lang.replace('_', '-').startsWith(u.lang.slice(0, 2)));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeak() {
  if (canSpeak()) speechSynthesis.cancel();
}
