import { createContext, type ComponentChildren } from 'preact';
import { useContext } from 'preact/hooks';

export interface Nav {
  navigate: (path: string, opts?: { startQuiz?: boolean }) => void;
  /** トップに戻って診断を始める */
  startQuiz: () => void;
}

export const NavContext = createContext<Nav>({ navigate: () => {}, startQuiz: () => {} });
export const useNav = () => useContext(NavContext);

/** SPA 内リンク（修飾キー付きクリックは通常のリンクとして扱う） */
export function Link(props: { href: string; class?: string; children: ComponentChildren; onClick?: () => void }) {
  const { navigate } = useNav();
  return (
    <a
      href={props.href}
      class={props.class}
      onClick={(e) => {
        props.onClick?.();
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(props.href);
      }}
    >
      {props.children}
    </a>
  );
}
