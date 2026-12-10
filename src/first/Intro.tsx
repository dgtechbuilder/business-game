import { useState, type Dispatch } from 'react';
import { START_CASH, type Action, type GameState } from '../state';
import { ksh } from '../money';
import { Avatar, LOOKS, NEEMA } from '../components/Avatar';
import { Btn, E } from '../components/ui';

/* The first two minutes: name the owner and pick a look, then Shangazi Neema's story in three short pages. No menus
   or walls of text first; the town opens straight after, with her hints guiding the first day. */

const NAMES = ['Amani', 'Wanjiku', 'Otieno', 'Chebet', 'Kofi', 'Amina', 'Zawadi', 'Baraka'];

function Skyline() {
  // the town's roofline in blue and yellow
  const blocks = [
    [0, 60, 70, '#1552b8'], [64, 40, 90, '#ffc61a'], [100, 70, 60, '#2f74e0'], [165, 50, 95, '#0a2557'], [210, 80, 55, '#ffc61a'],
    [285, 45, 80, '#1552b8'], [325, 60, 105, '#2f74e0'], [380, 70, 70, '#ffc61a'], [445, 55, 90, '#0a2557'], [495, 75, 60, '#1552b8'],
    [565, 50, 100, '#ffc61a'], [610, 65, 75, '#2f74e0'], [670, 55, 95, '#1552b8'], [720, 70, 65, '#ffc61a'], [785, 90, 85, '#0a2557'],
  ] as const;
  return (
    <svg className="skyline" viewBox="0 0 874 120" preserveAspectRatio="none" aria-hidden="true">
      {blocks.map(([x, w, h, c], i) => (
        <g key={i}>
          <rect x={x} y={120 - h} width={w} height={h} fill={c} stroke="#0a2557" strokeWidth="2" />
          <rect x={x - 3} y={120 - h - 6} width={w + 6} height={7} fill={c === '#ffc61a' ? '#1552b8' : '#ffc61a'} stroke="#0a2557" strokeWidth="2" />
          {Array.from({ length: Math.floor(w / 18) }, (_, k) => (
            <rect key={k} x={x + 6 + k * 18} y={120 - h + 14} width="9" height="11" fill="#bfe4ff" stroke="#0a2557" strokeWidth="1.2" />
          ))}
        </g>
      ))}
      {/* the clock tower */}
      <rect x="425" y="0" width="24" height="120" fill="#1552b8" stroke="#0a2557" strokeWidth="2" />
      <circle cx="437" cy="18" r="8" fill="#fff" stroke="#0a2557" strokeWidth="2" />
    </svg>
  );
}

export function Intro({ s, dispatch }: { s: GameState; dispatch: Dispatch<Action> }) {
  return (
    <div className="intro">
      <Skyline />
      <div className="abs" style={{ left: 0, right: 0, bottom: 0, height: 140, background: 'linear-gradient(180deg, #474c55 0 34px, #ffc61a 34px 38px, #d8955c 38px)' }} />
      {s.phase === 'create' ? <Create dispatch={dispatch} /> : <Story s={s} dispatch={dispatch} />}
    </div>
  );
}

function Create({ dispatch }: { dispatch: Dispatch<Action> }) {
  const [name, setName] = useState('');
  const [look, setLook] = useState(0);
  return (
    <div className="sheet" style={{ left: 177, top: 38, width: 520, padding: '18px 22px 16px' }}>
      <p className="dialog-plank">Business Game · Biashara Town</p>
      <div className="row" style={{ gap: 16, alignItems: 'flex-start', marginTop: 6 }}>
        <div style={{ width: 112, height: 112, borderRadius: '50%', overflow: 'hidden', background: 'var(--yellow)', boxShadow: '0 0 0 3px var(--navy)', flex: 'none' }}>
          <Avatar look={LOOKS[look]} size={112} title="You" />
        </div>
        <div className="col grow" style={{ gap: 7 }}>
          <p className="dialog-title" style={{ justifyContent: 'flex-start', fontSize: 18 }}>Who runs the businesses?</p>
          <input className="name-input" placeholder="Your name" value={name} maxLength={18} onChange={e => setName(e.target.value)} aria-label="Your name" onKeyDown={e => e.key === 'Enter' && dispatch({ type: 'create', name: name || 'Amani', look })} />
          <div className="row" style={{ flexWrap: 'wrap', gap: 5 }}>
            {NAMES.map(n => (
              <button key={n} type="button" className="pill-btn" onClick={() => setName(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="section-title" style={{ marginTop: 10 }}>
        Pick a look
      </p>
      <div className="row" style={{ gap: 10, justifyContent: 'center' }}>
        {LOOKS.map((l, i) => (
          <button key={i} type="button" className={`look-btn${look === i ? ' is-on' : ''}`} onClick={() => setLook(i)} aria-label={`Look ${i + 1}`} aria-pressed={look === i}>
            <Avatar look={l} size={54} />
          </button>
        ))}
      </div>
      <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}>
        <Btn size="big" onClick={() => dispatch({ type: 'create', name: name || 'Amani', look })}>
          Start ▸
        </Btn>
      </div>
    </div>
  );
}

function Story({ s, dispatch }: { s: GameState; dispatch: Dispatch<Action> }) {
  const [page, setPage] = useState(0);
  const name = s.owner?.name ?? 'Amani';
  const pages = [
    {
      emoji: '🥬',
      title: `Karibu, ${name}!`,
      text: `I am your Shangazi Neema. For twenty years I sold sukuma, tomatoes and onions from my Mama Mboga stall on the main road of Biashara Town. My knees are tired now. The stall is yours.`,
    },
    {
      emoji: '🏘️',
      title: 'The town is growing',
      text: 'Along the road, plots are for sale: a kibanda, a kinyozi, a car wash, a kitenge house, a mobile money booth, bodas, nyama choma, a posho mill, a supermarket, a jua kali garage, and one day the petrol station.',
    },
    {
      emoji: '⭐',
      title: 'Make every one a success',
      text: `Buy the right stock, price it fairly, pay your team well and listen to your customers. Each business earns five stars when it is truly successful and profitable. Here is ${ksh(START_CASH)} to start. Twende kazi!`,
    },
  ];
  const p = pages[page];
  return (
    <div className="sheet" style={{ left: 147, top: 40, width: 580, padding: '20px 24px 16px' }}>
      <p className="dialog-plank">The story so far · {page + 1} of 3</p>
      <div key={page} className="row" style={{ gap: 18, alignItems: 'center', animation: 'rise 0.3s ease both' }}>
        <div style={{ position: 'relative', flex: 'none' }}>
          <div style={{ width: 120, height: 120, borderRadius: '50%', overflow: 'hidden', background: 'var(--yellow)', boxShadow: '0 0 0 3px var(--navy)' }}>
            <Avatar look={NEEMA} size={120} title="Shangazi Neema" />
          </div>
          <span style={{ position: 'absolute', right: -8, bottom: -4, width: 44, height: 44, borderRadius: '50%', background: '#fff', display: 'grid', placeItems: 'center', boxShadow: '0 0 0 2.5px var(--navy)' }}>
            <E size={24}>{p.emoji}</E>
          </span>
        </div>
        <div className="col" style={{ gap: 6 }}>
          <p className="dialog-title" style={{ justifyContent: 'flex-start' }}>{p.title}</p>
          <p className="lead" style={{ fontSize: 11.5 }}>
            {p.text}
          </p>
        </div>
      </div>
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 16 }}>
        <span className="row" style={{ gap: 5 }}>
          {pages.map((_, i) => (
            <span key={i} style={{ width: 9, height: 9, borderRadius: '50%', background: i === page ? 'var(--blue)' : 'var(--blue-soft)' }} />
          ))}
        </span>
        <span className="row">
          {page > 0 && (
            <Btn kind="ghost" onClick={() => setPage(page - 1)}>
              Back
            </Btn>
          )}
          <Btn size="big" onClick={() => (page < 2 ? setPage(page + 1) : dispatch({ type: 'storyDone' }))}>
            {page < 2 ? 'Next ▸' : 'Open my stall ▸'}
          </Btn>
        </span>
      </div>
    </div>
  );
}
