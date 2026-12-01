import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { App } from '../src/app';
import { QUESTIONS } from '../src/data/questions';
import type { ElementKey } from '../src/data/elements';

function choose(qIndex: number, el: ElementKey) {
  const text = QUESTIONS[qIndex].choices.find((c) => c.el === el)!.text;
  fireEvent.click(screen.getByRole('button', { name: text }));
}

const events = () => (window.dataLayer ?? []).map((e) => e.event);

beforeEach(() => {
  history.replaceState(null, '', '/');
  sessionStorage.clear();
  localStorage.clear();
  window.dataLayer = [];
});
afterEach(cleanup);

describe('診断の流れ', () => {
  it('スタート → 12 問 → 結果にタイプ名、quiz_complete が計測される', () => {
    render(<App />);
    expect(events()).toContain('view_top');
    fireEvent.click(screen.getAllByRole('button', { name: '診断スタート' })[0]);
    expect(events()).toContain('quiz_start');
    expect(screen.getByTestId('progress').textContent).toBe('1/12');

    const plan: ElementKey[] = [...Array(7).fill('dig'), ...Array(5).fill('say')];
    plan.forEach((el, i) => {
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(QUESTIONS[i].text);
      if (i === 2) expect(screen.getByTestId('progress').textContent).toBe('3/12');
      choose(i, el);
    });

    expect(window.dataLayer).toContainEqual({ event: 'quiz_complete', type: 'dig-say' });
    expect(location.pathname).toBe('/t/dig-say/');
    expect(location.search).toBe('?me=1');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('深夜の考察コウモリ');
    expect(screen.getByText('あなたの推し活タイプは…')).toBeTruthy();
    expect(screen.getByText('58%')).toBeTruthy(); // 掘る 7/12
    expect(window.dataLayer).toContainEqual({ event: 'view_type', type: 'dig-say', me: true });
    expect(events().filter((e) => e === 'quiz_answer')).toHaveLength(12);
  });

  it('「1 つ戻る」で前の質問に戻り、回答をやり直せる', () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: '診断スタート' })[0]);
    choose(0, 'go');
    choose(1, 'go');
    expect(screen.getByTestId('progress').textContent).toBe('3/12');
    fireEvent.click(screen.getByRole('button', { name: '← 1 つ戻る' }));
    expect(screen.getByTestId('progress').textContent).toBe('2/12');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(QUESTIONS[1].text);
    // Q2 を buy にやり直して残りは buy → buy-go
    for (let i = 1; i < 12; i++) choose(i, 'buy');
    expect(location.pathname).toBe('/t/buy-go/');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('完全武装クジャク');
  });

  it('タイプページを直接開くと訪問者表示と「あなたも診断する」', () => {
    history.replaceState(null, '', '/t/go-dig/');
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('巡礼ラクダ');
    expect(screen.queryByText('あなたの推し活タイプは…')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'あなたも診断する' })).toHaveLength(2);
    expect(window.dataLayer).toContainEqual({ event: 'view_type', type: 'go-dig', me: false });
  });

  it('?me=1 でも保存データが無ければ訪問者表示', () => {
    history.replaceState(null, '', '/t/go-dig/?me=1');
    render(<App />);
    expect(screen.queryByText('あなたの推し活タイプは…')).toBeNull();
  });

  it('未知の id・パスは 404', () => {
    history.replaceState(null, '', '/t/foo-bar/');
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('ページが見つかりません');
    cleanup();
    history.replaceState(null, '', '/nope');
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('ページが見つかりません');
  });

  it('広告 2 か所・アフィリエイト・事前登録が出て、計測される', () => {
    render(<App />);
    expect(document.querySelector('[data-ad-slot="top"]')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: '診断スタート' })[0]);
    for (let i = 0; i < 12; i++) choose(i, 'go');
    expect(document.querySelector('[data-ad-slot="result"]')).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: /モバイルバッテリー/ }));
    expect(window.dataLayer).toContainEqual({ event: 'affiliate_click', type: 'go-say', item: 'モバイルバッテリー' });
    fireEvent.click(screen.getByRole('button', { name: '公開されたら知りたい' }));
    expect(window.dataLayer).toContainEqual({ event: 'premium_interest', type: 'go-say' });
    expect(screen.getByRole('button', { name: '登録しました ✓' })).toBeTruthy();
    const x = screen.getByRole('link', { name: 'X で共有' }) as HTMLAnchorElement;
    expect(x.href).not.toContain('me%3D1');
    expect(new URL(x.href).searchParams.get('url')).toBe('https://example.com/t/go-say/');
  });
});
