import { useState, type Dispatch } from 'react';
import { BIZ, bizDef } from '../sim/catalog';
import { GOALS, profitOver, starsForLevel, starsOf } from '../sim/model';
import { LOAN_DAYS, LOAN_RATE, OVERDRAFT_FEE, TOWN_GOALS, levelOf, loanLimit, totalStars, type Action, type GameState, type GoalsTab, type WalletTab } from '../state';
import { ksh, kshSigned, num } from '../money';
import { COUNTRIES, COUNTRY_IDS, countryDef } from '../sim/region';
import { LIGHTING_LOOKS, lightingLook } from '../lighting/looks';
import { Dialog, Page } from '../components/Page';
import { Avatar, LOOKS, NEEMA } from '../components/Avatar';
import { Btn, E, Meter, Stars, Switch, Tile } from '../components/ui';
import { useOffline } from '../net/offline';
import { promptInstall, useInstallWay } from '../net/install';
import { trackOffline } from '../analytics/useAnalytics';

/* The owner's pages: the wallet (cash, the SACCO loan, every business's books), goals, the main menu, settings
   and how to play. */

export function WalletPage({ s, dispatch, tab }: { s: GameState; dispatch: Dispatch<Action>; tab: WalletTab }) {
  const tabs: { id: WalletTab; label: string; icon: string }[] = [
    { id: 'cash', label: 'Cash', icon: '💰' },
    { id: 'loan', label: 'SACCO loan', icon: '🏦' },
    { id: 'books', label: 'All businesses', icon: '📒' },
  ];
  return (
    <Page title="Wallet" emoji="👛" tabs={tabs} tab={tab} onTab={t => dispatch({ type: 'open', modal: { kind: 'wallet', tab: t } })} onClose={() => dispatch({ type: 'close' })} foot={<>Cash {ksh(s.cash)}</>}>
      {tab === 'cash' && <Cash s={s} />}
      {tab === 'loan' && <LoanTab s={s} dispatch={dispatch} />}
      {tab === 'books' && <AllBooks s={s} dispatch={dispatch} />}
    </Page>
  );
}

function Cash({ s }: { s: GameState }) {
  const rows = [...s.ledger].reverse().slice(0, 60);
  const today = s.ledger.filter(e => e.day === s.day).reduce((a, e) => a + e.amount, 0);
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="grid-3">
        <Tile label="Cash" value={ksh(s.cash)} tone={s.cash < 0 ? 'bad' : 'yellow'} sub={s.cash < 0 ? `Overdrawn: ${Math.round(OVERDRAFT_FEE * 100)}% fee a day` : `Your ${countryDef().wallet} and the till`} />
        <Tile label="Moved today" value={kshSigned(today)} sub="Stock, upgrades, the counter" />
        <Tile label="Best day" value={ksh(s.bestDay)} sub="Profit, every business together" />
      </div>
      <p className="section-title">Every payment in and out</p>
      <table className="table">
        <tbody>
          {rows.map((e, i) => (
            <tr key={i}>
              <td style={{ width: 52 }} className="muted">
                Day {e.day}
              </td>
              <td>
                {e.biz && <E>{bizDef(e.biz).emoji}</E>} {e.text}
              </td>
              <td className={`num ${e.amount >= 0 ? 'good' : 'bad'}`}>{kshSigned(e.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LoanTab({ s, dispatch }: { s: GameState; dispatch: Dispatch<Action> }) {
  const limit = loanLimit(s);
  const options = [10_000, 25_000, 50_000, 100_000, 250_000, 500_000].filter(x => x < limit);
  const [amount, setAmount] = useState(Math.min(limit, 30_000));
  const owed = Math.round(amount * (1 + LOAN_RATE));
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="row" style={{ gap: 10 }}>
        <span style={{ width: 44, height: 44, borderRadius: '50%', overflow: 'hidden', background: 'var(--yellow)', boxShadow: '0 0 0 2px var(--navy)', flex: 'none' }}>
          <Avatar look={NEEMA} size={44} />
        </span>
        <p className="lead">
          The <b>Biashara SACCO</b> is the town’s savings and credit co-operative. It lends to members to grow a business: you pay back {Math.round(LOAN_RATE * 100)}% more, a little every day for {LOAN_DAYS} days. Borrow to open a business that will earn more than the loan costs, not to cover losses.
        </p>
      </div>
      {s.loan ? (
        <>
          <div className="grid-3">
            <Tile label="Still owed" value={ksh(s.loan.owed)} tone="bad" sub={`Borrowed ${ksh(s.loan.principal)} on day ${s.loan.day}`} />
            <Tile label="Paid each day" value={ksh(s.loan.daily)} sub="At the close of the day" />
            <Tile label="Days left" value={Math.ceil(s.loan.owed / s.loan.daily)} sub={<Meter value={1 - s.loan.owed / Math.round(s.loan.principal * (1 + LOAN_RATE))} tone="good" style={{ marginTop: 3 }} />} />
          </div>
          <div className="row">
            <Btn onClick={() => dispatch({ type: 'repayLoan' })} disabled={s.cash < s.loan.owed}>
              Repay it all · {ksh(s.loan.owed)}
            </Btn>
            <span className="lead">Repaying early costs nothing extra.</span>
          </div>
        </>
      ) : (
        <>
          <div className="grid-3">
            <Tile label="You can borrow" value={ksh(limit)} sub="More as you open businesses" tone="yellow" />
            <Tile label="You repay" value={ksh(owed)} sub={`${ksh(Math.ceil(owed / LOAN_DAYS))} a day for ${LOAN_DAYS} days`} />
            <Tile label="It costs" value={ksh(owed - amount)} sub={`${Math.round(LOAN_RATE * 100)}% of the loan`} />
          </div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
            {[...options, limit].map(x => (
              <Btn key={x} size="small" kind={amount === x ? 'on' : 'ghost'} onClick={() => setAmount(x)}>
                {ksh(x)}
              </Btn>
            ))}
          </div>
          <div>
            <Btn size="big" onClick={() => dispatch({ type: 'takeLoan', amount })}>
              🏦 Borrow {ksh(amount)}
            </Btn>
          </div>
        </>
      )}
    </div>
  );
}

function AllBooks({ s, dispatch }: { s: GameState; dispatch: Dispatch<Action> }) {
  const open = BIZ.filter(d => s.biz[d.id].open);
  return (
    <div className="col" style={{ gap: 6 }}>
      <p className="lead">Which businesses earn, and which need help? Tap one to open it.</p>
      <table className="table">
        <thead>
          <tr>
            <th>Business</th>
            <th className="num">Yesterday</th>
            <th className="num">Last 7 days</th>
            <th className="num">Since opening</th>
            <th className="num">Paid back</th>
            <th>Stars</th>
          </tr>
        </thead>
        <tbody>
          {open.map(d => {
            const b = s.biz[d.id];
            const last = b.history[b.history.length - 1];
            return (
              <tr key={d.id} style={{ cursor: 'pointer' }} onClick={() => dispatch({ type: 'open', modal: { kind: 'biz', id: d.id, tab: 'books' } })}>
                <td>
                  <span className="prod">
                    <E>{d.emoji}</E> {d.name}
                  </span>
                </td>
                <td className={`num ${last && last.profit < 0 ? 'bad' : 'good'}`}>{last ? kshSigned(last.profit) : '—'}</td>
                <td className={`num ${profitOver(b, 7) < 0 ? 'bad' : 'good'}`}>{kshSigned(profitOver(b, 7))}</td>
                <td className={`num ${b.total.profit < 0 ? 'bad' : 'good'}`}>{kshSigned(b.total.profit)}</td>
                <td className="num">{Math.max(0, Math.min(100, Math.round((b.total.profit / d.open) * 100)))}%</td>
                <td>
                  <Stars value={starsOf(b)} size={10} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function GoalsPage({ s, dispatch, tab }: { s: GameState; dispatch: Dispatch<Action>; tab: GoalsTab }) {
  const level = levelOf(s);
  const stars = totalStars(s);
  const tabs: { id: GoalsTab; label: string; icon: string }[] = [
    { id: 'businesses', label: 'Businesses', icon: '🏪' },
    { id: 'town', label: 'Town goals', icon: '🏙️' },
  ];
  const next = starsForLevel(level + 1);
  return (
    <Page
      title="Goals"
      emoji="🏆"
      tabs={tabs}
      tab={tab}
      onTab={t => dispatch({ type: 'open', modal: { kind: 'goals', tab: t } })}
      onClose={() => dispatch({ type: 'close' })}
      foot={
        <>
          Town level {level}
          <br />
          {stars} ★ · {next - stars} to level {level + 1}
          <Meter value={1 - (next - stars) / 3} tone="yellow" style={{ marginTop: 4 }} />
        </>
      }
    >
      {tab === 'businesses' ? (
        <div className="col" style={{ gap: 6 }}>
          <p className="lead">
            Make every business <b>successful and profitable</b>: each has five goals, one star each. Stars raise the town level, and a higher level opens bigger businesses.
          </p>
          <div className="grid-2">
            {BIZ.map(d => {
              const b = s.biz[d.id];
              const locked = !b.open && level < d.level;
              return (
                <button key={d.id} type="button" className="menu-item" onClick={() => dispatch({ type: 'open', modal: b.open ? { kind: 'biz', id: d.id, tab: 'books' } : { kind: 'plot', id: d.id } })} style={{ alignItems: 'flex-start' }}>
                  <E size={22}>{locked ? '🔒' : d.emoji}</E>
                  <span className="grow">
                    <b>
                      {d.name} {b.open && <Stars value={starsOf(b)} size={9} />}
                    </b>
                    {b.open ? (
                      <small>
                        {GOALS.map(g => (
                          <span key={g.id} style={{ color: b.goals.includes(g.id) ? 'var(--good)' : undefined, marginRight: 6 }}>
                            {b.goals.includes(g.id) ? '✓' : '·'} {g.name}
                          </span>
                        ))}
                      </small>
                    ) : (
                      <small>{locked ? `Town level ${d.level} · opens for ${ksh(d.open)}` : `For sale · ${ksh(d.open)}`}</small>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="col" style={{ gap: 6 }}>
          <p className="lead">Bigger goals for the whole town.</p>
          <div className="grid-2">
            {TOWN_GOALS.map(g => {
              const done = s.townGoals.includes(g.id);
              return (
                <div key={g.id} className={`goal${done ? ' is-done' : ''}`}>
                  <i className="emoji">{done ? g.emoji : '☆'}</i>
                  <span>
                    <b>{g.name}</b>
                    <small>{g.line}</small>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Page>
  );
}

export function MainMenu({ s, dispatch }: { s: GameState; dispatch: Dispatch<Action> }) {
  const open = (modal: GameState['modal']) => modal && dispatch({ type: 'open', modal });
  const items = [
    { emoji: '🏙️', label: 'Town', note: 'Back to the street', run: () => dispatch({ type: 'home' }) },
    { emoji: '📰', label: 'Morning paper', note: 'Today’s weather and news', run: () => open({ kind: 'news' }) },
    { emoji: '👛', label: 'Wallet', note: 'Cash and every payment', run: () => open({ kind: 'wallet', tab: 'cash' }) },
    { emoji: '🏦', label: 'SACCO loan', note: 'Borrow to grow', run: () => open({ kind: 'wallet', tab: 'loan' }) },
    { emoji: '📒', label: 'All businesses', note: 'Which ones earn', run: () => open({ kind: 'wallet', tab: 'books' }) },
    { emoji: '🏆', label: 'Goals', note: 'Stars and town level', run: () => open({ kind: 'goals', tab: 'businesses' }) },
    ...(s.report ? [{ emoji: '📊', label: 'Last day’s report', note: `Day ${s.report.day}`, run: () => open({ kind: 'report' }) }] : []),
    { emoji: '❓', label: 'How to play', note: 'The basics of running a business', run: () => open({ kind: 'help' }) },
    { emoji: '⚙️', label: 'Settings', note: 'Name, sound, play offline', run: () => open({ kind: 'settings' }) },
  ];
  const opened = BIZ.filter(d => s.biz[d.id].open);
  return (
    <Dialog plank="Main menu" width={600} label="Main menu" onClose={() => dispatch({ type: 'close' })}>
      <p className="section-title" style={{ marginTop: 4 }}>
        {s.owner?.name ?? 'Owner'} · Town level {levelOf(s)} · {ksh(s.cash)}
      </p>
      <div className="menu-grid">
        {items.map(it => (
          <button key={it.label} type="button" className="menu-item" onClick={it.run}>
            <E>{it.emoji}</E>
            <span>
              <b>{it.label}</b>
              <small>{it.note}</small>
            </span>
          </button>
        ))}
      </div>
      <p className="section-title" style={{ marginTop: 8 }}>
        Your businesses
      </p>
      <div className="row" style={{ flexWrap: 'wrap', gap: 5 }}>
        {opened.map(d => (
          <Btn key={d.id} size="small" kind="ghost" onClick={() => open({ kind: 'biz', id: d.id, tab: 'today' })}>
            {d.emoji} {d.short}
          </Btn>
        ))}
      </div>
    </Dialog>
  );
}

export function SettingsPage({ s, dispatch }: { s: GameState; dispatch: Dispatch<Action> }) {
  const [name, setName] = useState(s.owner?.name ?? '');
  const [look, setLook] = useState(s.owner?.look ?? 0);
  const [sure, setSure] = useState(false);
  return (
    <Dialog plank="Settings" width={560} label="Settings" onClose={() => dispatch({ type: 'close' })}>
      <div className="grid-2" style={{ marginTop: 6, gap: 14 }}>
        <div className="col" style={{ gap: 6 }}>
          <p className="section-title">The owner</p>
          <input className="name-input" value={name} maxLength={18} onChange={e => setName(e.target.value)} aria-label="Your name" />
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
            {LOOKS.map((l, i) => (
              <button key={i} type="button" className={`look-btn${look === i ? ' is-on' : ''}`} style={{ width: 40, height: 40 }} onClick={() => setLook(i)} aria-label={`Look ${i + 1}`} aria-pressed={look === i}>
                <Avatar look={l} size={40} />
              </button>
            ))}
          </div>
          <Btn size="small" onClick={() => (dispatch({ type: 'rename', name, look }), dispatch({ type: 'toast', text: 'Saved.' }))}>
            Save
          </Btn>
          <p className="section-title" style={{ marginTop: 6 }}>
            Lighting
          </p>
          <div className="row" role="radiogroup" aria-label="Lighting" style={{ flexWrap: 'wrap', gap: 5 }}>
            {LIGHTING_LOOKS.map(l => (
              <button key={l.id} type="button" role="radio" aria-checked={s.settings.lighting === l.id} data-lighting={l.id} className={`country-btn lighting-btn${s.settings.lighting === l.id ? ' is-on' : ''}`} onClick={() => s.settings.lighting !== l.id && dispatch({ type: 'lighting', look: l.id })}>
                {l.label}
              </button>
            ))}
          </div>
          <p className="lead" style={{ fontSize: 8.5 }}>
            {lightingLook(s.settings.lighting).note}.
          </p>
        </div>
        <div className="col" style={{ gap: 8 }}>
          <p className="section-title">Sound and motion</p>
          {(
            [
              ['sound', 'Sound effects'],
              ['music', 'Music'],
              ['reduceMotion', 'Reduce motion'],
            ] as const
          ).map(([k, label]) => (
            <div key={k} className="row" style={{ justifyContent: 'space-between', fontSize: 10.5, fontWeight: 600 }}>
              {label}
              <Switch on={s.settings[k]} onChange={v => dispatch({ type: 'setting', key: k, value: v })} label={label} />
            </div>
          ))}
          <p className="section-title" style={{ marginTop: 6 }}>
            Where the town is
          </p>
          <div className="row" role="radiogroup" aria-label="Country" style={{ flexWrap: 'wrap', gap: 5 }}>
            {COUNTRY_IDS.map(c => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={s.settings.country === c}
                aria-label={COUNTRIES[c].name}
                className={`country-btn${s.settings.country === c ? ' is-on' : ''}`}
                onClick={() => s.settings.country !== c && (dispatch({ type: 'country', country: c }), dispatch({ type: 'toast', text: `Moved to ${COUNTRIES[c].name}: prices in ${COUNTRIES[c].money.code}.` }))}
              >
                <span aria-hidden="true">{COUNTRIES[c].flag}</span> {COUNTRIES[c].money.code}
              </button>
            ))}
          </div>
          <p className="section-title" style={{ marginTop: 6 }}>
            Start again
          </p>
          {sure ? (
            <div className="row">
              <Btn kind="ghost" size="small" onClick={() => setSure(false)}>
                Keep playing
              </Btn>
              <Btn size="small" onClick={() => dispatch({ type: 'reset' })}>
                Yes, start a new town
              </Btn>
            </div>
          ) : (
            <Btn kind="ghost" size="small" onClick={() => setSure(true)}>
              Start a new game…
            </Btn>
          )}
          <p className="lead" style={{ fontSize: 8.5 }}>
            Your game is saved on this phone. Day {s.day} · {num(s.ledger.length)} payments recorded.
          </p>
        </div>
      </div>
      <OnYourPhone />
    </Dialog>
  );
}

/* Settings › On your phone: whether the whole game is kept for playing with no signal, and adding it to the home
   screen (src/net). Shown only where the browser can do these things. */
function OnYourPhone() {
  const off = useOffline();
  const way = useInstallWay();
  if (off.state === 'unsupported' && way === 'none') return null;
  const offline = {
    checking: 'Checking whether the game is kept on this phone…',
    ready: 'Ready to play offline: the whole game is kept on this phone.',
    partial: `Part of the game is kept on this phone (${off.kept ?? 0} of ${off.total ?? 0} files). Download the rest where there is a signal.`,
    downloading: 'Downloading the game to this phone…',
    unsupported: '',
  }[off.state];
  // the browser's own appinstalled event sends app_installed (src/main.tsx)
  const install = () => void promptInstall();
  return (
    <div className="col" style={{ gap: 6, marginTop: 10 }}>
      <p className="section-title">On your phone</p>
      {offline && (
        <div className="phone-row offline-status" data-state={off.state}>
          <E>{off.state === 'ready' ? '✅' : '📶'}</E>
          <span>{offline}</span>
          {off.state === 'partial' && (
            <Btn size="small" kind="ghost" onClick={() => (off.download(), trackOffline(off.kept ?? 0, off.total ?? 0))}>
              Download the rest
            </Btn>
          )}
        </div>
      )}
      {way === 'prompt' && (
        <div className="phone-row">
          <E>📲</E>
          <span>Add Business Game to your home screen: it opens full screen, like an app.</span>
          <Btn size="small" onClick={install}>
            Add to home screen
          </Btn>
        </div>
      )}
      {way === 'ios' && (
        <div className="phone-row">
          <E>📲</E>
          <span>
            To add Business Game to your home screen, tap <b>Share</b> in Safari, then <b>Add to Home Screen</b>.
          </span>
        </div>
      )}
      {way === 'installed' && (
        <div className="phone-row">
          <E>📲</E>
          <span>Business Game is on your home screen.</span>
        </div>
      )}
    </div>
  );
}

export function HelpPage({ dispatch }: { dispatch: Dispatch<Action> }) {
  const steps = [
    ['📰', 'Read the morning paper', 'Weather, market days, paydays, power cuts and big orders change who comes to each business today.'],
    ['📦', 'Stock up', 'Buy what today will sell at the wholesale price. Too little and customers leave; too much and fresh things go off.'],
    ['🏷️', 'Price it fairly', 'The town knows what things cost. Dearer earns more a sale but drives people away and costs stars.'],
    ['👥', 'Match the team to the crowd', 'Each worker serves so many customers a day. Long queues lose sales; idle workers still cost wages. Pay fairly.'],
    ['🛎️', 'Serve at the counter', 'Serve up to six customers yourself in each business. Right first time makes them happier, and some tip.'],
    ['🛠️', 'Upgrade', 'Shade, fridges, generators, training and managers: paid once, they work every day after.'],
    ['🌙', 'Close the day', 'See every business’s profit and what went wrong. Then the next morning begins.'],
    ['⭐', 'Earn the five stars', 'First customers, a profitable day, a profitable week, a 4-star reputation, and paying back what it cost.'],
  ];
  return (
    <Dialog plank="How to play" width={640} label="How to play" onClose={() => dispatch({ type: 'close' })}>
      <p className="lead" style={{ textAlign: 'center', marginTop: 6 }}>
        Run the businesses of Biashara Town and make <b>every one successful and profitable</b>.
      </p>
      <div className="grid-2" style={{ marginTop: 8, gap: 6 }}>
        {steps.map(([e, t, l]) => (
          <div key={t} className="goal">
            <i className="emoji" style={{ background: 'var(--yellow-soft)' }}>
              {e}
            </i>
            <span>
              <b>{t}</b>
              <small>{l}</small>
            </span>
          </div>
        ))}
      </div>
    </Dialog>
  );
}
