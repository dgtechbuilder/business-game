import { createContext, useContext, type CSSProperties } from 'react';

/* Navigation every screen shares, as in TemoLima: Back (one step), Menu (the main menu), Town (all the way home). */

export interface NavApi {
  menu: () => void;
  home: () => void;
}

export const NavContext = createContext<NavApi>({ menu: () => undefined, home: () => undefined });
export const useNav = () => useContext(NavContext);

export function NavBar({ onBack, hideMenu, hideHome, style }: { onBack?: () => void; hideMenu?: boolean; hideHome?: boolean; style?: CSSProperties }) {
  const nav = useNav();
  return (
    <nav className="navbar" aria-label="Navigation" style={style}>
      {onBack && (
        <button type="button" className="nav-btn" onClick={onBack} aria-label="Back">
          <i aria-hidden="true">←</i>
          <span>Back</span>
        </button>
      )}
      {!hideMenu && (
        <button type="button" className="nav-btn" onClick={nav.menu} aria-label="Main menu">
          <i aria-hidden="true">☰</i>
          <span>Menu</span>
        </button>
      )}
      {!hideHome && (
        <button type="button" className="nav-btn" onClick={nav.home} aria-label="Back to town">
          <i aria-hidden="true">⌂</i>
          <span>Town</span>
        </button>
      )}
    </nav>
  );
}

export function CloseX({ onClick, style }: { onClick: () => void; style?: CSSProperties }) {
  return (
    <button type="button" className="close-x" onClick={onClick} aria-label="Close" style={{ right: 22, top: 9, ...style }}>
      ✕
    </button>
  );
}
