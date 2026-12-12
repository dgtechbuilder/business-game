import { useEffect, useMemo, useRef, useState, type Dispatch } from 'react';
import { BIZ, BIZ_IDS, bizDef, type BizId } from '../sim/catalog';
import { SPELLS, WEATHER } from '../sim/calendar';
import { starsOf, type DayCtx } from '../sim/model';
import { adviceFor } from '../sim/advice';
import { ctxOf, levelOf, totalStars, dayLine, type Action, type GameState } from '../state';
import { starsForLevel } from '../sim/model';
import { ksh, kshShort, kshSigned } from '../money';
import { Avatar, LOOKS, NEEMA } from '../components/Avatar';
import { Btn, E, Meter, Stars } from '../components/ui';
import { STAGE_H, STAGE_W } from '../fit';
import { createTown, type TownApi } from './engine';

/* The town screen: the 3D street, a label over every plot, and the HUD round it (the owner, the day and the weather,
   the cash, the businesses, and the big yellow Close the day button). */

export function Town({ s, dispatch, paused, scale }: { s: GameState; dispatch: Dispatch<Action>; paused: boolean; scale: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const api = useRef<TownApi | null>(null);
  const labels = useRef(new Map<BizId, HTMLDivElement>());
  const [ready, setReady] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const ctx = useMemo(() => ctxOf(s), [s]);
  const level = levelOf(s);
  const pick = useRef<(id: BizId) => void>(() => undefined);
  pick.current = (id: BizId) => dispatch({ type: 'open', modal: s.biz[id].open ? { kind: 'biz', id, tab: 'today' } : { kind: 'plot', id } });

  // the 3D town is built once the fonts for its signs have arrived (or after a short wait)
  useEffect(() => {
    let dead = false;
    const fonts = Promise.race([Promise.all([document.fonts?.load('700 40px Poppins'), document.fonts?.load('600 40px Poppins'), document.fonts?.load('40px "Biashara Icons"', '🥬')]).catch(() => undefined), new Promise(r => setTimeout(r, 1800))]);
    fonts.then(() => {
      if (dead || !canvas.current) return;
      try {
        api.current = createTown(canvas.current, id => pick.current(id), { width: STAGE_W, height: STAGE_H, reduceMotion: s.settings.reduceMotion, lighting: s.settings.lighting });
        setReady(true);
      } catch {
        setReady(false);
      }
    });
    return () => {
      dead = true;
      api.current?.dispose();
      api.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const plotsKey = BIZ_IDS.map(id => `${s.biz[id].open ? 1 : 0}${level >= bizDef(id).level ? 1 : 0}`).join('');
  useEffect(() => {
    api.current?.update({ plots: Object.fromEntries(BIZ_IDS.map(id => [id, { open: s.biz[id].open, locked: level < bizDef(id).level, upgrades: s.biz[id].upgrades.length }])) as never, weather: ctx.weather });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, plotsKey, ctx.weather]);
  useEffect(() => api.current?.setPaused(paused), [paused, ready]);
  useEffect(() => api.current?.setLighting(s.settings.lighting), [s.settings.lighting, ready]);
  useEffect(() => api.current?.setPixelRatio(Math.min(2.5, (window.devicePixelRatio || 1) * Math.max(0.5, scale))), [scale, ready]);

  // the labels follow their buildings
  useEffect(() => {
    if (!ready) return;
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (paused) return;
      for (const [id, el] of labels.current) {
        const p = api.current?.labelAt(id);
        if (!p) {
          el.style.visibility = 'hidden';
          continue;
        }
        el.style.visibility = 'visible';
        // kept clear of the HUD along the top edge
        el.style.transform = `translate(${p.x}px, ${Math.max(78, p.y)}px) translate(-50%, -100%) scale(${p.scale})`;
      }
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [ready, paused]);

  const focus = (id: BizId) => {
    api.current?.focus(id);
    pick.current(id);
  };

  const open = BIZ.filter(d => s.biz[d.id].open);
  const alerts = Object.fromEntries(open.map(d => [d.id, adviceFor(d.id, s.biz[d.id], ctx).some(a => a.urgent)])) as Record<BizId, boolean>;
  const stars = totalStars(s);
  const toNext = starsForLevel(level + 1) - stars;
  const look = LOOKS[s.owner?.look ?? 0];
  const coach = coachOf(s, ctx);
  const urgent = open.filter(d => alerts[d.id]);
  const w = WEATHER[ctx.weather];
  const news = ctx.news.length;

  const closeDay = () => {
    if (urgent.length && !confirm) setConfirm(true);
    else {
      setConfirm(false);
      dispatch({ type: 'closeDay' });
    }
  };

  return (
    <div className="town" data-lighting={s.settings.lighting}>
      <canvas ref={canvas} width={STAGE_W} height={STAGE_H} aria-label="Biashara Town: tap a building to open it" />
      {!ready && <div className="abs" style={{ inset: 0, display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700, background: 'linear-gradient(180deg,#8fd0ff,#d8955c)' }}>Building Biashara Town…</div>}

      {ready &&
        BIZ.map(d => {
          const b = s.biz[d.id];
          const last = b.history[b.history.length - 1];
          const locked = !b.open && level < d.level;
          return (
            <div key={d.id} ref={el => void (el ? labels.current.set(d.id, el) : labels.current.delete(d.id))} className={`blabel${b.open ? '' : locked ? ' is-locked' : ' is-sale'}`}>
              <button type="button" className="blabel-card" onClick={() => focus(d.id)} aria-label={`${d.name}${b.open ? '' : locked ? ', locked' : ', for sale'}`}>
                <E size={15}>{locked ? '🔒' : d.emoji}</E>
                <span>
                  <b>{d.short}</b>
                  {b.open ? (
                    <small>
                      <Stars value={starsOf(b)} size={8} /> {last ? <span className={last.profit >= 0 ? 'good' : 'bad'}>{kshSigned(last.profit)}</span> : <span className="muted">new</span>}
                    </small>
                  ) : (
                    <small style={{ color: locked ? '#4a6290' : '#2a1f00' }}>{locked ? `Level ${d.level}` : kshShort(d.open)}</small>
                  )}
                </span>
                {b.open && alerts[d.id] && <span className="blabel-alert" aria-label="Needs you">!</span>}
              </button>
              <span className="blabel-tail" />
            </div>
          );
        })}

      {/* the owner, their level and the stars to the next one */}
      <button type="button" className="hud hud-owner" onClick={() => dispatch({ type: 'open', modal: { kind: 'goals', tab: 'businesses' } })} aria-label="My goals">
        <span className="av">
          <Avatar look={look} size={38} />
        </span>
        <span style={{ textAlign: 'left' }}>
          <b>{s.owner?.name ?? 'Owner'}</b>
          <small>
            Town level {level} · {stars} ★ · {toNext} to next
          </small>
          <Meter value={1 - toNext / 3} tone="yellow" style={{ width: 92, marginTop: 3, height: 5 }} label="To the next level" />
        </span>
      </button>

      <div className="hud row" style={{ left: '50%', top: 12, transform: 'translateX(-50%)', gap: 6 }}>
        <button type="button" className="hud-chip" onClick={() => dispatch({ type: 'open', modal: { kind: 'news' } })} aria-label="The morning paper">
          <E size={14}>{ctx.spell ? SPELLS[ctx.spell.kind].emoji : w.emoji}</E> {dayLine(s.day)}
          {!!news && <span style={{ color: 'var(--yellow)' }}>· 📰 {news}</span>}
        </button>
      </div>

      <div className="hud row" style={{ right: 22, top: 12, gap: 6 }}>
        <button type="button" className={`hud-chip hud-cash${s.cash < 0 ? ' is-neg' : ''}`} onClick={() => dispatch({ type: 'open', modal: { kind: 'wallet', tab: 'cash' } })} aria-label={`Cash ${ksh(s.cash)}: open the wallet`}>
          💰 {ksh(s.cash)}
        </button>
        <button type="button" className="nav-btn" onClick={() => dispatch({ type: 'menu' })} aria-label="Main menu">
          <i aria-hidden="true">☰</i>
          <span>Menu</span>
        </button>
      </div>

      <div className="hud col" style={{ right: 22, top: 56, gap: 9, alignItems: 'center' }}>
        <button type="button" className="hud-round" onClick={() => dispatch({ type: 'open', modal: { kind: 'goals', tab: 'businesses' } })}>
          <span className="ring">🏆</span>
          GOALS
        </button>
        <button type="button" className="hud-round" onClick={() => dispatch({ type: 'open', modal: { kind: 'wallet', tab: 'loan' } })}>
          <span className="ring">🏦</span>
          SACCO
        </button>
        <button type="button" className="hud-round" onClick={() => dispatch({ type: 'open', modal: { kind: 'news' } })}>
          <span className="ring">
            📰{!!news && <em>{news}</em>}
          </span>
          NEWS
        </button>
      </div>

      {coach && (
        <div className="coach" style={{ left: 22, bottom: 60 }} role="status">
          <span className="av">
            <Avatar look={NEEMA} size={46} title="Shangazi Neema" />
          </span>
          <p dangerouslySetInnerHTML={{ __html: coach }} />
        </div>
      )}

      <div className="hud biz-bar" aria-label="Your businesses">
        {open.map(d => (
          <button key={d.id} type="button" className={`biz-chip${alerts[d.id] ? ' is-alert' : ''}`} onClick={() => focus(d.id)}>
            <E size={17}>{d.emoji}</E>
            <span style={{ textAlign: 'left' }}>
              {d.short}
              <small className={alerts[d.id] ? 'bad' : 'muted'}>{alerts[d.id] ? 'Needs you' : <Stars value={starsOf(s.biz[d.id])} size={8} />}</small>
            </span>
          </button>
        ))}
        {open.length < BIZ.length && (
          <button type="button" className="biz-chip is-new" onClick={() => dispatch({ type: 'open', modal: { kind: 'goals', tab: 'businesses' } })}>
            <E size={15}>➕</E> Open more
          </button>
        )}
      </div>

      <Btn className="hud close-day" onClick={closeDay} label="Close the day">
        <span>
          Close the day ▸<small>{open.length === 1 ? 'See how you did' : `${open.length} businesses`}</small>
        </span>
      </Btn>

      {confirm && (
        <div className="dialog" role="dialog" aria-modal="true" aria-label="Close the day?">
          <div className="scrim" onClick={() => setConfirm(false)} />
          <div className="sheet dialog-sheet" style={{ width: 400 }}>
            <p className="dialog-title" style={{ fontSize: 16 }}>Close the day?</p>
            <p className="lead" style={{ textAlign: 'center', margin: '6px 0 8px' }}>
              {urgent.length === 1 ? 'One business needs you first:' : `${urgent.length} businesses need you first:`}
            </p>
            <div className="col" style={{ gap: 5 }}>
              {urgent.map(d => (
                <div key={d.id} className="advice is-bad">
                  <i className="emoji">{d.emoji}</i>
                  <span>
                    <b>{d.short}</b>: {adviceFor(d.id, s.biz[d.id], ctx).find(a => a.urgent)?.text}
                  </span>
                  <Btn size="small" onClick={() => (setConfirm(false), dispatch({ type: 'open', modal: { kind: 'biz', id: d.id, tab: adviceFor(d.id, s.biz[d.id], ctx).find(a => a.urgent)?.tab ?? 'today' } }))}>
                    Fix
                  </Btn>
                </div>
              ))}
            </div>
            <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
              <Btn kind="ghost" onClick={() => setConfirm(false)}>
                Not yet
              </Btn>
              <Btn onClick={closeDay}>Close it anyway</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Shangazi Neema's hint on the town screen: the guided first day, then the next big step. */
export function coachOf(s: GameState, ctx: DayCtx): string | null {
  const mboga = s.biz.mboga;
  if (!s.guided) {
    const stocked = Object.values(mboga.stock).some(n => n > 0);
    if (!stocked) return `Karibu! Tap your <b>Mama Mboga</b> stall and buy today’s stock: sukuma, tomatoes, onions.`;
    if (mboga.counter.served < 2) return `Good! Now serve a few customers yourself at the <b>counter</b>. Happy customers come back.`;
    return `Well done. When you are ready, tap <b>Close the day</b> to see what you earned.`;
  }
  const open = BIZ_IDS.filter(id => s.biz[id].open);
  if (open.length === 1 && s.day <= 12) return s.cash >= bizDef('kibanda').open ? `You can afford a second business! Tap the <b>Kibanda</b> plot across the road.` : `Next: open a <b>second business</b>. Save up, or borrow from the <b>SACCO</b> (it costs 10%).`;
  const urgent = open.find(id => adviceFor(id, s.biz[id], ctx).some(a => a.urgent));
  if (urgent && s.day <= 20) return `The <b>${bizDef(urgent).short}</b> needs you before you close the day (see the red <b>!</b>).`;
  return null;
}
