/** ゲームの入口。ページの「プレイ」を押したときに、はじめて読みこまれる。 */
import './ui/game.css';
import { Game } from './game.ts';

export type Mounted = { dispose: () => void };

/**
 * host の中にゲームを作る。3D 表示が使えない環境では例外を投げる。
 * audioContext は、ボタンを押したその場で作っておいたもの（あれば、それで音を鳴らす）。
 */
export function mountGame(host: HTMLElement, onExit: () => void, audioContext: AudioContext | null = null): Mounted {
  const game = new Game(host, { onExit, audioContext });
  return { dispose: () => game.dispose() };
}
