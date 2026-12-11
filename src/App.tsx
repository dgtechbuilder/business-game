import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Intro } from './first/Intro';
import { NavContext } from './components/Nav';
import { BizPage } from './screens/BizPage';
import { NewsDialog, PlotDialog, ReportDialog } from './screens/Dialogs';
import { GoalsPage, HelpPage, MainMenu, SettingsPage, WalletPage } from './screens/Pages';
import { Counter } from './serve/Counter';
import { pathOf, useGame } from './state';
import { setMusic, setSoundOn, sfx, startMusic } from './sfx';
import { fitScale } from './fit';
import { useAnalytics } from './analytics/useAnalytics';
import { AnalyticsConsent } from './analytics/Consent';

// the 3D town (and three.js with it) loads while the player names their owner and reads the story
const loadTown = () => import('./town/Town');
const Town = lazy(() => loadTown().then(m => ({ default: m.Town })));

/* The stage is fitted to the window and re-fitted on every resize and rotation (as in TemoLima). */
function useStageScale() {
  const size = () => fitScale(document.documentElement.clientWidth || window.innerWidth, document.documentElement.clientHeight || window.innerHeight);
  const [scale, setScale] = useState(size);
  useLayoutEffect(() => {
    const timers: number[] = [];
    const fit = () => setScale(size());
    const onChange = () => {
      fit();
      timers.splice(0).forEach(t => window.clearTimeout(t));
      for (const ms of [100, 300, 700]) timers.push(window.setTimeout(fit, ms));
    };
    window.addEventListener('resize', onChange);
    window.addEventListener('orientationchange', onChange);
    window.visualViewport?.addEventListener('resize', onChange);
    return () => {
      timers.forEach(t => window.clearTimeout(t));
      window.removeEventListener('resize', onChange);
      window.removeEventListener('orientationchange', onChange);
      window.visualViewport?.removeEventListener('resize', onChange);
    };
  }, []);
  return scale;
}

export default function App() {
  const [s, rawDispatch] = useGame();
  // every action passes through the analytics (src/analytics), which notes what changed; nothing is sent when it is off
  const dispatch = useAnalytics(s, rawDispatch);
  const scale = useStageScale();

  // Play-tests: ?dev in a dev build exposes the state and the dispatch as window.__biz (never in production)
  const live = useRef(s);
  live.current = s;
  useEffect(() => {
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('dev')) void import('./dev/hook').then(m => m.install(() => live.current, dispatch));
  }, [dispatch]);

  // the address bar names the screen on show; Back and Forward work
  const path = pathOf(s);
  const fromUrl = useRef(false);
  const first = useRef(true);
  useEffect(() => {
    const onHash = () => {
      fromUrl.current = true;
      dispatch({ type: 'route', path: window.location.hash });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [dispatch]);
  useEffect(() => {
    const replace = first.current || fromUrl.current;
    first.current = false;
    fromUrl.current = false;
    const words = path.slice(1).split('/').map(w => w.replace(/^./, c => c.toUpperCase()));
    document.title = `${words.join(' · ')} · Business Game`;
    if (window.location.hash === `#${path}`) return;
    const url = `${window.location.pathname}${window.location.search}#${path}`;
    if (replace) window.history.replaceState(null, '', url);
    else window.history.pushState(null, '', url);
  }, [path]);

  // fetch the town while the intro is on screen
  useEffect(() => {
    if (s.phase !== 'play') {
      const id = window.setTimeout(() => void loadTown().catch(() => undefined), 800);
      return () => window.clearTimeout(id);
    }
  }, [s.phase]);

  // the morning paper opens on its own at the start of each day (after the guided first day)
  useEffect(() => {
    if (s.phase === 'play' && s.guided && !s.modal && s.newsDay < s.day) dispatch({ type: 'open', modal: { kind: 'news' } });
  }, [s.phase, s.guided, s.modal, s.newsDay, s.day, dispatch]);

  // sound
  useLayoutEffect(() => setSoundOn(s.settings.sound), [s.settings.sound]);
  useEffect(() => setMusic(s.settings.music), [s.settings.music]);
  useEffect(() => {
    if (s.sfx) sfx[s.sfx.kind]();
  }, [s.sfx]);
  useEffect(() => {
    const go = () => startMusic();
    window.addEventListener('pointerdown', go, { once: true });
    window.addEventListener('keydown', go, { once: true });
    return () => {
      window.removeEventListener('pointerdown', go);
      window.removeEventListener('keydown', go);
    };
  }, []);

  // a toast shows for a few seconds
  const [toastOn, setToastOn] = useState(false);
  useEffect(() => {
    if (!s.toast) return;
    setToastOn(true);
    const id = window.setTimeout(() => setToastOn(false), 3400);
    return () => window.clearTimeout(id);
  }, [s.toast]);

  const nav = useMemo(() => ({ menu: () => dispatch({ type: 'menu' }), home: () => dispatch({ type: 'home' }) }), [dispatch]);
  const m = s.modal;

  return (
    <NavContext.Provider value={nav}>
      <div className="viewport">
        <div className={`stage${s.settings.reduceMotion ? ' reduce-motion' : ''}`} style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
          {s.phase !== 'play' ? (
            <Intro s={s} dispatch={dispatch} />
          ) : (
            <>
              <Suspense fallback={<div className="abs" style={{ inset: 0, display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700, background: 'linear-gradient(180deg,#8fd0ff,#d8955c)' }}>Opening Biashara Town…</div>}>
                <Town key={s.settings.country} s={s} dispatch={dispatch} paused={!!m && m.kind !== 'plot'} scale={scale} />
              </Suspense>
              {m?.kind === 'biz' && <BizPage s={s} dispatch={dispatch} id={m.id} tab={m.tab} />}
              {m?.kind === 'plot' && <PlotDialog s={s} dispatch={dispatch} id={m.id} />}
              {m?.kind === 'serve' && <Counter key={`${m.id}-${s.day}`} s={s} dispatch={dispatch} id={m.id} />}
              {m?.kind === 'report' && <ReportDialog s={s} dispatch={dispatch} />}
              {m?.kind === 'news' && <NewsDialog s={s} dispatch={dispatch} />}
              {m?.kind === 'wallet' && <WalletPage s={s} dispatch={dispatch} tab={m.tab} />}
              {m?.kind === 'goals' && <GoalsPage s={s} dispatch={dispatch} tab={m.tab} />}
              {m?.kind === 'menu' && <MainMenu s={s} dispatch={dispatch} />}
              {m?.kind === 'settings' && <SettingsPage s={s} dispatch={dispatch} />}
              {m?.kind === 'help' && <HelpPage dispatch={dispatch} />}
            </>
          )}
          <AnalyticsConsent />
          {toastOn && s.toast && (
            <div key={s.toast.id} className="toast" role="status">
              {s.toast.text}
            </div>
          )}
        </div>
        <div className="rotate-hint">Turn your phone sideways to play Business Game.</div>
      </div>
    </NavContext.Provider>
  );
}
