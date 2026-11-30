import { useEffect, type ReactNode } from 'react';
import { CloseX, NavBar } from './Nav';

/* A full page with sections down the left (as TemoLima's Settings, Climate and Wallet): the business pages, the
   wallet, goals, settings. */

export function Page<T extends string>({ title, emoji, tabs, tab, onTab, foot, children, onClose, onBack }: { title: string; emoji: string; tabs: { id: T; label: string; icon: string; badge?: number }[]; tab: T; onTab: (t: T) => void; foot?: ReactNode; children: ReactNode; onClose: () => void; onBack?: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const here = tabs.find(t => t.id === tab) ?? tabs[0];
  return (
    <div className="page" role="dialog" aria-modal="true" aria-label={title}>
      <div className="scrim" onClick={onClose} />
      <div className="sheet page-panel">
        <nav className="page-tabs" aria-label={`${title} sections`}>
          <p className="page-heading">
            <span className="emoji">{emoji}</span>
            {title}
          </p>
          {tabs.map(t => (
            <button key={t.id} type="button" className={`page-tab${tab === t.id ? ' is-on' : ''}`} aria-current={tab === t.id ? 'page' : undefined} onClick={() => onTab(t.id)}>
              <i className="emoji" aria-hidden="true">{t.icon}</i>
              {t.label}
              {!!t.badge && <b>{t.badge}</b>}
            </button>
          ))}
          {foot && <div className="page-foot">{foot}</div>}
        </nav>
        <section className="page-content" aria-label={here.label}>
          {children}
        </section>
      </div>
      <p className="page-title-bar">
        <span className="emoji" aria-hidden="true">{emoji}</span> {title} · <b>{here.label}</b>
      </p>
      <NavBar onBack={onBack ?? onClose} style={{ right: 62, top: 10 }} />
      <CloseX onClick={onClose} />
    </div>
  );
}

/** A dialog in the middle of the stage, with a blue plank for its title. */
export function Dialog({ plank, width, children, onClose, label, nav = true }: { plank?: string; width: number; children: ReactNode; onClose: () => void; label: string; nav?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="dialog" role="dialog" aria-modal="true" aria-label={label}>
      <div className="scrim" onClick={onClose} />
      <div className="sheet dialog-sheet" style={{ width }}>
        {plank && <p className="dialog-plank">{plank}</p>}
        {children}
      </div>
      {nav && <NavBar onBack={onClose} style={{ right: 62, top: 10 }} />}
      <CloseX onClick={onClose} />
    </div>
  );
}
