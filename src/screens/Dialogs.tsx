import { useMemo, useState, type Dispatch } from 'react';
import { BIZ, BIZ_IDS, bizDef, type BizId } from '../sim/catalog';
import { SPELLS, WEATHER, WEEKDAYS_LONG, dateOf, MONTHS, weekdayOf } from '../sim/calendar';
import { GOALS, NEIGHBOURS, NEIGHBOUR_LIFT, demandOf, neighboursOf, nextStar } from '../sim/model';
import { TOWN_GOALS, ctxOf, levelOf, loanLimit, type Action, type GameState } from '../state';
import { ksh, kshSigned } from '../money';
import { countryDef } from '../sim/region';
import { shareDay } from '../share/shareCard';
import { trackShared } from '../analytics/useAnalytics';
import { Dialog } from '../components/Page';
import { Avatar, NEEMA } from '../components/Avatar';
import { Btn, E, Stars, Tile } from '../components/ui';

/* The dialogs over the town: opening a new business on its plot, the day's report, and the morning paper. */

export function PlotDialog({ s, dispatch, id }: { s: GameState; dispatch: Dispatch<Action>; id: BizId }) {
  const def = bizDef(id);
  const level = levelOf(s);
  const locked = level < def.level;
  const short = s.cash < def.open;
  const wages = def.staffStart * def.wage;
  const loan = loanLimit(s);
  const sends = BIZ_IDS.filter(x => NEIGHBOURS[x].includes(id));
  const names = (ids: BizId[]) => ids.map(x => `${bizDef(x).emoji} ${bizDef(x).short}`).join(' or ');
  const canBorrow = !s.loan && short && s.cash + loan >= def.open;
  return (
    <Dialog plank={locked ? 'Locked plot' : 'Plot for sale'} width={560} label={def.name} onClose={() => dispatch({ type: 'close' })}>
      <div className="row" style={{ alignItems: 'flex-start', gap: 14, marginTop: 6 }}>
        <div style={{ width: 92, height: 92, borderRadius: 20, display: 'grid', placeItems: 'center', background: 'var(--yellow)', boxShadow: '0 0 0 3px var(--navy)', flex: 'none' }}>
          <E size={52}>{def.emoji}</E>
        </div>
        <div className="col grow" style={{ gap: 4 }}>
          <p className="dialog-title" style={{ justifyContent: 'flex-start', fontSize: 17 }}>{def.name}</p>
          <p className="section-title" style={{ margin: 0 }}>
            {def.kind}
          </p>
          <p className="lead">{def.about}</p>
          <p className="lead" style={{ fontSize: 9 }}>
            <b>Shangazi says:</b> {def.tip}
          </p>
        </div>
      </div>
      <div className="grid-4" style={{ marginTop: 10 }}>
        <Tile label="To open" value={ksh(def.open)} tone={short ? 'bad' : 'yellow'} sub={short ? `You have ${ksh(s.cash)}` : 'Paid once'} />
        <Tile label="Rent & running" value={`${ksh(def.rent + def.utilities)}/day`} sub="Paid every day" />
        <Tile label="Team" value={`${def.staffStart} workers`} sub={`${ksh(wages)} a day in wages`} />
        <Tile label="Busiest" value={WEEKDAYS_LONG[def.week.indexOf(Math.max(...def.week))]} sub={def.rain < 0.9 ? 'Quiet in the rain' : def.rain > 1.1 ? 'Busy in the rain' : 'Rain or shine'} />
      </div>
      <p className="lead" style={{ textAlign: 'center', marginTop: 8 }}>
        🤝 <b>Good neighbours:</b> gets more customers when you also have {names(NEIGHBOURS[id])}
        {sends.length > 0 && <>, and sends some to {names(sends)}</>}.
      </p>
      <div className="row" style={{ justifyContent: 'center', marginTop: 8, gap: 8 }}>
        {locked ? (
          <p className="lead" style={{ textAlign: 'center' }}>
            🔒 Reach <b>town level {def.level}</b> to open this ({(def.level - 1) * 3} stars). Earn stars by making your businesses successful: each has five goals.
          </p>
        ) : (
          <>
            {canBorrow && (
              <Btn kind="blue" onClick={() => dispatch({ type: 'open', modal: { kind: 'wallet', tab: 'loan' } })}>
                🏦 Borrow from the SACCO
              </Btn>
            )}
            <Btn size="big" onClick={() => dispatch({ type: 'openBiz', id })} disabled={short}>
              Open for {ksh(def.open)}
            </Btn>
          </>
        )}
      </div>
    </Dialog>
  );
}

export function ReportDialog({ s, dispatch }: { s: GameState; dispatch: Dispatch<Action> }) {
  const r = s.report;
  const [sharing, setSharing] = useState(false);
  if (!r) return null;
  const served = r.lines.reduce((a, l) => a + l.record.served, 0);
  const lost = r.lines.reduce((a, l) => a + l.record.queueLost, 0);
  const newStars = r.lines.reduce((a, l) => a + l.newGoals.length, 0);
  const notes = r.lines.flatMap(l => l.record.notes.map(n => ({ id: l.id, n })));
  const stars = r.profit > 0 ? (r.lines.every(l => l.record.profit > 0) ? 3 : 2) : 1;
  // the star that is nearest across the street, measured on the businesses as they stand after the close
  const near = BIZ.map(d => ({ d, n: nextStar(d, s.biz[d.id]) }))
    .filter((x): x is { d: (typeof BIZ)[number]; n: NonNullable<ReturnType<typeof nextStar>> } => !!x.n)
    .sort((a, b) => b.n.value - a.n.value)[0];
  const share = async () => {
    setSharing(true);
    const how = await shareDay(r, s.owner?.name ?? 'Amani', levelOf(s));
    setSharing(false);
    trackShared(how, r.day);
    if (how === 'downloaded') dispatch({ type: 'toast', text: 'Saved the picture: send it from your photos.' });
    if (how === 'failed') dispatch({ type: 'toast', text: 'Couldn’t make the picture on this phone.' });
  };
  return (
    <Dialog width={640} label={`Day ${r.day} closed`} onClose={() => dispatch({ type: 'reportDone' })} nav={false}>
      <p className="dialog-title">
        Day {r.day} closed <Stars value={stars} max={3} size={16} />
      </p>
      <div className="grid-4" style={{ marginTop: 8 }}>
        <Tile label="Profit today" value={kshSigned(r.profit)} tone={r.profit >= 0 ? 'good' : 'bad'} sub={r.profit >= 0 ? `Every ${countryDef().money.coin} counts` : 'Read the advice below'} />
        <Tile label="Customers served" value={served} sub={lost ? `${lost} gave up on a queue` : 'Nobody turned away'} tone={lost > served * 0.15 ? 'bad' : undefined} />
        <Tile label="Cash now" value={ksh(r.cashAfter)} sub={`${kshSigned(r.cashAfter - r.cashBefore)} today${r.loanPaid ? ` · loan ${ksh(r.loanPaid)}` : ''}`} tone={r.cashAfter < 0 ? 'bad' : 'yellow'} />
        <Tile label="Stars earned" value={newStars ? `+${newStars} ★` : '—'} sub={r.levelAfter > r.levelBefore ? `Town level ${r.levelAfter}!` : `Town level ${r.levelAfter}`} tone={newStars ? 'good' : undefined} />
      </div>
      <table className="table" style={{ marginTop: 6 }}>
        <thead>
          <tr>
            <th>Business</th>
            <th className="num">Served</th>
            <th className="num">Sales</th>
            <th className="num">Costs</th>
            <th className="num">Profit</th>
            <th>Reputation</th>
          </tr>
        </thead>
        <tbody>
          {r.lines.map(l => {
            const d = bizDef(l.id);
            const costs = l.record.revenue - l.record.profit;
            const up = l.record.rep - l.repBefore;
            return (
              <tr key={l.id}>
                <td>
                  <span className="prod">
                    <E>{d.emoji}</E>
                    <span>
                      {d.short}
                      {l.newGoals.length > 0 && <small style={{ color: 'var(--yellow-deep)', fontWeight: 700 }}>★ {l.newGoals.map(g => GOALS.find(x => x.id === g)!.name).join(', ')}</small>}
                    </span>
                  </span>
                </td>
                <td className="num">
                  {l.record.served}
                  {l.record.queueLost > 0 && <small className="bad"> (−{l.record.queueLost})</small>}
                </td>
                <td className="num">{ksh(l.record.revenue)}</td>
                <td className="num">{ksh(costs)}</td>
                <td className={`num ${l.record.profit >= 0 ? 'good' : 'bad'}`}>
                  <b>{kshSigned(l.record.profit)}</b>
                </td>
                <td>
                  <Stars value={l.record.rep} size={10} /> <small className={up >= 0 ? 'good' : 'bad'}>{up >= 0.005 ? '▲' : up <= -0.005 ? '▼' : ''}</small>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {near && (
        <div className="next-star" data-goal={near.n.goal}>
          <span>
            <E>{near.d.emoji}</E> <b>Nearest star:</b> {near.d.short}, {GOALS.find(g => g.id === near.n.goal)!.name.toLowerCase()}
          </span>
          <i>
            <u style={{ width: `${Math.round(near.n.value * 100)}%` }} />
          </i>
          <small>{near.n.goal === 'loved' ? `${near.n.have.toFixed(1)} of ${near.n.need} stars reputation` : near.n.goal === 'week' ? `${near.n.have} of ${near.n.need} days` : `${ksh(near.n.have)} of ${ksh(near.n.need)}`}</small>
        </div>
      )}
      {(notes.length > 0 || r.newTownGoals.length > 0 || r.fee > 0 || r.managerBought > 0) && (
        <div className="col" style={{ gap: 3, maxHeight: 64, overflowY: 'auto' }}>
          {r.newTownGoals.map(g => {
            const t = TOWN_GOALS.find(x => x.id === g)!;
            return (
              <p key={g} className="advice is-good">
                <i className="emoji">{t.emoji}</i> <b>Town goal: {t.name}!</b> {t.line}.
              </p>
            );
          })}
          {notes.map((x, i) => (
            <p key={i} className="advice" style={{ padding: '3px 8px' }}>
              <i className="emoji">{bizDef(x.id).emoji}</i> {x.n}
            </p>
          ))}
          {r.managerBought > 0 && <p className="advice" style={{ padding: '3px 8px' }}>🧑🏾‍💼 Your managers bought {ksh(r.managerBought)} of stock for the morning.</p>}
          {r.fee > 0 && <p className="advice is-bad" style={{ padding: '3px 8px' }}>🏧 Overdraft fee {ksh(r.fee)}: your cash went below zero.</p>}
        </div>
      )}
      <div className="row" style={{ justifyContent: 'center', marginTop: 10, gap: 10 }}>
        <Btn kind="ghost" size="big" disabled={sharing} onClick={() => void share()} label="Share my day">
          Share my day 📤
        </Btn>
        <Btn size="big" onClick={() => dispatch({ type: 'reportDone' })}>
          Next morning ☀️
        </Btn>
      </div>
    </Dialog>
  );
}

export function NewsDialog({ s, dispatch }: { s: GameState; dispatch: Dispatch<Action> }) {
  const ctx = useMemo(() => ctxOf(s), [s]);
  const date = dateOf(s.day);
  const w = WEATHER[ctx.weather];
  // which of the player's businesses will be busy or quiet today
  const open = BIZ.filter(d => s.biz[d.id].open);
  const busy = open
    .map(d => {
      const now = demandOf(d, s.biz[d.id], ctx).footfall;
      const usual = d.footfall * (0.25 + 0.3 * s.biz[d.id].rep) * (1 + NEIGHBOUR_LIFT) ** neighboursOf(d.id, ctx.open).length;
      return { d, f: now / usual };
    })
    .sort((a, b) => b.f - a.f);
  return (
    <Dialog plank="Biashara Daily · the morning paper" width={600} label="The morning paper" onClose={() => dispatch({ type: 'newsDone' })} nav={false}>
      <div className="row" style={{ alignItems: 'flex-start', gap: 12, marginTop: 6 }}>
        <div className="col" style={{ width: 150, alignItems: 'center', gap: 2, padding: 8, borderRadius: 14, background: 'var(--navy)', color: '#fff' }}>
          <E size={34}>{w.emoji}</E>
          <b style={{ fontSize: 13 }}>{w.name}</b>
          {ctx.spell && (
            <span className="spell-tag" data-spell={ctx.spell.kind} style={{ fontSize: 10, fontWeight: 700, padding: '1px 8px', borderRadius: 99, background: ctx.spell.kind === 'drought' ? '#d8955c' : '#1552b8' }}>
              {SPELLS[ctx.spell.kind].emoji} {SPELLS[ctx.spell.kind].name}
            </span>
          )}
          <span style={{ fontSize: 10, color: 'var(--yellow)' }}>
            {WEEKDAYS_LONG[weekdayOf(s.day)]} {date.getUTCDate()} {MONTHS[date.getUTCMonth()]}
          </span>
          <span style={{ fontSize: 9, opacity: 0.8 }}>Day {s.day}</span>
        </div>
        <div className="col grow" style={{ gap: 5 }}>
          <p className="section-title" style={{ margin: 0 }}>
            Today in Biashara Town
          </p>
          {ctx.news.length === 0 && <p className="advice">☕ A quiet, ordinary day. Good for getting the basics right.</p>}
          {ctx.news.map((n, i) => (
            <div key={i} className={`advice${n.good ? ' is-good' : ' is-bad'}`}>
              <i className="emoji">{n.emoji}</i>
              <span>
                <b>{n.title}</b>
                {n.biz && <> · {bizDef(n.biz).short}</>}. {n.line}
              </span>
            </div>
          ))}
        </div>
      </div>
      {busy.length > 0 && (
        <>
          <p className="section-title" style={{ marginTop: 8 }}>
            For your businesses
          </p>
          <div className="why">
            {busy.map(({ d, f }) => (
              <span key={d.id} className={f > 1.08 ? 'up' : f < 0.92 ? 'down' : undefined}>
                {d.emoji} {d.short}: {f > 1.08 ? `busy (+${Math.round((f - 1) * 100)}%)` : f < 0.92 ? `quiet (−${Math.round((1 - f) * 100)}%)` : 'a normal day'}
              </span>
            ))}
          </div>
        </>
      )}
      <div className="row" style={{ marginTop: 10, gap: 10 }}>
        <span className="av" style={{ width: 40, height: 40, borderRadius: '50%', overflow: 'hidden', background: 'var(--yellow)', boxShadow: '0 0 0 2px var(--navy)', flex: 'none' }}>
          <Avatar look={NEEMA} size={40} />
        </span>
        <p className="lead grow">Read the day before you decide: stock and staff for the crowd that is coming, not the one that came yesterday.</p>
        <Btn size="big" onClick={() => dispatch({ type: 'newsDone' })}>
          Start the day
        </Btn>
      </div>
    </Dialog>
  );
}
