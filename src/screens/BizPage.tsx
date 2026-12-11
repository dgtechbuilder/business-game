import { useMemo, useState, type Dispatch } from 'react';
import { ADS, WAGES, bizDef, type BizDef, type BizId } from '../sim/catalog';
import { WEATHER } from '../sim/calendar';
import { GOALS, boostsOf, demandOf, priceOf, profitOver, suggestedStock, wholesale, type BizState, type DayCtx } from '../sim/model';
import { adviceFor } from '../sim/advice';
import { COUNTER_MAX, ctxOf, type Action, type BizTab, type GameState } from '../state';
import { ksh, kshSigned, num } from '../money';
import { Page } from '../components/Page';
import { Btn, E, Meter, Stars, Tile } from '../components/ui';

/* A business's own page: today's picture and advice, the stock, the prices and advertising, the team, the
   upgrades and the books. Every control changes today's numbers at once, so the player sees what a choice does. */

const TABS: { id: BizTab; label: string; icon: string }[] = [
  { id: 'today', label: 'Today', icon: '📋' },
  { id: 'stock', label: 'Stock', icon: '📦' },
  { id: 'prices', label: 'Prices & ads', icon: '🏷️' },
  { id: 'team', label: 'Team', icon: '👥' },
  { id: 'upgrades', label: 'Upgrades', icon: '🛠️' },
  { id: 'books', label: 'Books', icon: '📒' },
];

export function BizPage({ s, dispatch, id, tab }: { s: GameState; dispatch: Dispatch<Action>; id: BizId; tab: BizTab }) {
  const def = bizDef(id);
  const b = s.biz[id];
  const ctx = useMemo(() => ctxOf(s), [s]);
  const advice = adviceFor(id, b, ctx);
  const urgent = advice.filter(a => a.urgent);
  const go = (t: BizTab) => dispatch({ type: 'open', modal: { kind: 'biz', id, tab: t } });
  const tabs = TABS.map(t => ({ ...t, badge: urgent.filter(a => a.tab === t.id).length || undefined }));
  return (
    <Page
      title={def.name}
      emoji={def.emoji}
      tabs={tabs}
      tab={tab}
      onTab={go}
      onClose={() => dispatch({ type: 'close' })}
      foot={
        <>
          <Stars value={b.goals.length} size={12} />
          <br />
          {b.goals.length}/5 goals · rep {b.rep.toFixed(1)}
        </>
      }
    >
      {tab === 'today' && <Today def={def} b={b} s={s} ctx={ctx} dispatch={dispatch} go={go} />}
      {tab === 'stock' && <Stock def={def} b={b} s={s} ctx={ctx} dispatch={dispatch} />}
      {tab === 'prices' && <Prices def={def} b={b} ctx={ctx} dispatch={dispatch} />}
      {tab === 'team' && <Team def={def} b={b} ctx={ctx} dispatch={dispatch} />}
      {tab === 'upgrades' && <Upgrades def={def} b={b} s={s} dispatch={dispatch} />}
      {tab === 'books' && <Books def={def} b={b} />}
    </Page>
  );
}

type P = { def: BizDef; b: BizState; ctx: DayCtx; dispatch: Dispatch<Action> };

function Today({ def, b, s, ctx, dispatch, go }: P & { s: GameState; go: (t: BizTab) => void }) {
  const d = demandOf(def, b, ctx);
  const last = b.history[b.history.length - 1];
  const advice = adviceFor(def.id, b, ctx);
  const goods = def.products.filter(p => p.goods);
  const stocked = goods.filter(p => (b.stock[p.id] ?? 0) > 0).length;
  const counterLeft = COUNTER_MAX - b.counter.served;
  const manager = boostsOf(def, b).manager;
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="grid-4">
        <Tile label="Reputation" value={<Stars value={b.rep} size={13} />} sub={`${b.rep.toFixed(1)} of 5 · ${b.rep >= 4 ? 'loved' : b.rep >= 3 ? 'liked' : b.rep >= 2 ? 'so-so' : 'poor'}`} />
        <Tile label="Yesterday" value={last ? kshSigned(last.profit) : '—'} tone={last ? (last.profit >= 0 ? 'good' : 'bad') : undefined} sub={last ? `${last.served} served · ${ksh(last.revenue)} sales` : 'Your first day'} />
        <Tile label="Expected today" value={`~${Math.round(d.customers)} customers`} sub={`Your team serves ~${Math.round(d.capacity)}`} tone={d.customers > d.capacity * 1.15 ? 'bad' : undefined} />
        <Tile label="Stock" value={goods.length ? `${stocked} of ${goods.length} items` : 'Services'} sub={goods.length ? (manager ? 'Your manager buys it' : stocked < goods.length ? 'Some shelves empty' : 'Shelves stocked') : 'Supplies paid as used'} tone={goods.length && stocked < goods.length && !manager ? 'bad' : undefined} />
      </div>
      <div className="why" aria-label="What moves today’s crowd">
        <span>
          <E>{WEATHER[ctx.weather].emoji}</E> {WEATHER[ctx.weather].name}
        </span>
        {d.why
          .filter(w => w.label !== 'Reputation' || Math.abs(w.f - 1) > 0.05)
          .map(w => (
            <span key={w.label} className={w.f > 1 ? 'up' : 'down'}>
              {w.label} {w.f > 1 ? '▲' : '▼'} {Math.round(Math.abs(w.f - 1) * 100)}%
            </span>
          ))}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <Btn onClick={() => dispatch({ type: 'open', modal: { kind: 'serve', id: def.id } })} disabled={counterLeft <= 0}>
          🛎️ Serve at the counter ({counterLeft} left)
        </Btn>
        {goods.length > 0 && (
          <Btn kind="blue" onClick={() => dispatch({ type: 'buySuggested', id: def.id })}>
            📦 Buy today’s stock
          </Btn>
        )}
        <span className="muted" style={{ fontSize: 9, marginLeft: 'auto' }}>
          Cash {ksh(s.cash)}
        </span>
      </div>
      <p className="section-title">Shangazi Neema says</p>
      <div className="col" style={{ gap: 5 }}>
        {advice.length === 0 && (
          <div className="advice">
            <i className="emoji">🙂</i>
            <span>{def.tip}</span>
          </div>
        )}
        {advice.slice(0, 6).map((a, i) => (
          <div key={i} className={`advice${a.tone === 'bad' ? ' is-bad' : a.tone === 'good' ? ' is-good' : ''}`}>
            <i className="emoji">{a.urgent ? '❗' : a.tone === 'bad' ? '⚠️' : a.tone === 'good' ? '👍' : '💡'}</i>
            <span>{a.text}</span>
            {a.tab && a.tab !== 'today' && (
              <Btn size="small" kind="ghost" onClick={() => go(a.tab!)}>
                {TABS.find(t => t.id === a.tab)?.label} ›
              </Btn>
            )}
          </div>
        ))}
      </div>
      <p className="lead" style={{ fontSize: 9 }}>
        <b>{def.kind}.</b> {def.about}
      </p>
    </div>
  );
}

function Stock({ def, b, s, ctx, dispatch }: P & { s: GameState }) {
  const want = suggestedStock(def, b, ctx);
  const goods = def.products.filter(p => p.goods);
  const services = def.products.filter(p => !p.goods);
  const d = demandOf(def, b, ctx);
  const served = Math.min(1, d.capacity / Math.max(1, d.customers));
  const totalSuggested = goods.reduce((a, p) => a + (want[p.id] ?? 0) * wholesale(ctx, def.id, p, b), 0);
  const [amount, setAmount] = useState<Record<string, number>>({});
  return (
    <div className="col" style={{ gap: 6 }}>
      {goods.length > 0 ? (
        <>
          <div className="row">
            <p className="lead grow">
              Buy at today’s wholesale prices before you close the day. Stock you do not sell stays for tomorrow{goods.some(p => (p.spoil ?? 0) > 0.2) ? ', but fresh things go off overnight' : ''}.
            </p>
            <Btn onClick={() => dispatch({ type: 'buySuggested', id: def.id })} disabled={totalSuggested <= 0}>
              Buy suggested · {ksh(totalSuggested)}
            </Btn>
          </div>
          <table className="table">
            <thead>
              <tr>
                <th>Item</th>
                <th className="num">In stock</th>
                <th className="num">Should sell</th>
                <th className="num">Wholesale</th>
                <th className="num">Goes off</th>
                <th style={{ textAlign: 'center' }}>Buy</th>
              </tr>
            </thead>
            <tbody>
              {goods.map(p => {
                const unit = wholesale(ctx, def.id, p, b);
                const n = amount[p.id] ?? Math.max(1, want[p.id] || Math.ceil(p.per * 5));
                const step = n >= 50 ? 10 : n >= 10 ? 5 : 1;
                const move = unit / p.cost - 1;
                const sell = Math.round(d.want[p.id] * served);
                return (
                  <tr key={p.id}>
                    <td>
                      <span className="prod">
                        <E>{p.emoji}</E>
                        <span>
                          {p.name}
                          <small>a {p.unit}</small>
                        </span>
                      </span>
                    </td>
                    <td className="num">
                      <b className={(b.stock[p.id] ?? 0) <= 0 ? 'bad' : undefined}>{num(b.stock[p.id] ?? 0)}</b>
                    </td>
                    <td className="num">~{num(sell)}</td>
                    <td className="num">
                      {ksh(unit)}
                      {Math.abs(move) >= 0.03 && <small className={move > 0 ? 'bad' : 'good'}> {move > 0 ? '▲' : '▼'}</small>}
                    </td>
                    <td className="num muted">{p.spoil ? `${Math.round(p.spoil * (1 - boostsOf(def, b).keep) * 100)}%` : 'never'}</td>
                    <td>
                      <span className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                        <span className="stepper">
                          <button type="button" aria-label={`Fewer ${p.name}`} onClick={() => setAmount({ ...amount, [p.id]: Math.max(1, n - step) })}>
                            −
                          </button>
                          <output>{num(n)}</output>
                          <button type="button" aria-label={`More ${p.name}`} onClick={() => setAmount({ ...amount, [p.id]: n + step })}>
                            +
                          </button>
                        </span>
                        <Btn size="small" onClick={() => dispatch({ type: 'buyStock', id: def.id, pid: p.id, n })} disabled={s.cash < unit}>
                          {ksh(n * unit)}
                        </Btn>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      ) : (
        <p className="lead">This business sells services, so there is nothing to stock: the supplies each one uses are paid as you go.</p>
      )}
      {services.length > 0 && (
        <>
          <p className="section-title">Services · supplies paid as used</p>
          <div className="grid-3">
            {services.map(p => (
              <div key={p.id} className="tile">
                <span className="prod">
                  <E>{p.emoji}</E>
                  <span>
                    {p.name}
                    <small>{p.cost ? `${ksh(p.cost)} of supplies a ${p.unit}` : 'No supplies: pure commission'}</small>
                  </span>
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Prices({ def, b, ctx, dispatch }: P) {
  const d = demandOf(def, b, ctx);
  return (
    <div className="col" style={{ gap: 6 }}>
      <div className="row">
        <p className="lead grow">The town knows what things should cost. Dearer earns more on each sale but sends people away and costs you stars; cheaper brings them in but earns little.</p>
        <Btn size="small" kind="ghost" onClick={() => dispatch({ type: 'fairPrices', id: def.id })}>
          Fair prices
        </Btn>
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>Item</th>
            <th className="num">Costs you</th>
            <th className="num">Town expects</th>
            <th style={{ textAlign: 'center' }}>Your price</th>
            <th className="num">Margin</th>
            <th className="num">Buyers</th>
          </tr>
        </thead>
        <tbody>
          {def.products.map(p => {
            const price = priceOf(p, b);
            const cost = p.goods ? (b.stockCost[p.id] ?? p.cost) : p.cost;
            const step = p.price >= 1000 ? 100 : p.price >= 200 ? 10 : p.price >= 50 ? 5 : 1;
            const ratio = price / p.price;
            const cap = p.max ? Math.floor(p.price * p.max) : Infinity;
            return (
              <tr key={p.id}>
                <td>
                  <span className="prod">
                    <E>{p.emoji}</E>
                    <span>
                      {p.name}
                      <small>{p.fixed ? 'Set by the network' : p.max ? 'Capped by the regulator' : `a ${p.unit}`}</small>
                    </span>
                  </span>
                </td>
                <td className="num">{ksh(cost)}</td>
                <td className="num">{ksh(p.price)}</td>
                <td style={{ textAlign: 'center' }}>
                  <span className="stepper">
                    <button type="button" aria-label={`Lower the price of ${p.name}`} disabled={p.fixed || price - step < 1} onClick={() => dispatch({ type: 'setPrice', id: def.id, pid: p.id, price: price - step })}>
                      −
                    </button>
                    <output className={ratio >= 1.15 ? 'bad' : ratio <= 0.85 ? 'good' : undefined}>{ksh(price)}</output>
                    <button type="button" aria-label={`Raise the price of ${p.name}`} disabled={p.fixed || price + step > cap} onClick={() => dispatch({ type: 'setPrice', id: def.id, pid: p.id, price: price + step })}>
                      +
                    </button>
                  </span>
                </td>
                <td className={`num ${price - cost > 0 ? 'good' : 'bad'}`}>{ksh(price - cost)}</td>
                <td className="num">~{num(d.want[p.id] / p.per)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="section-title">Advertising · paid every day it runs</p>
      <div className="grid-2">
        {ADS.map(a => (
          <button key={a.id} type="button" className={`choice${b.ads === a.id ? ' is-on' : ''}`} onClick={() => dispatch({ type: 'setAds', id: def.id, ads: a.id })} aria-pressed={b.ads === a.id}>
            <b>
              <E>{a.emoji}</E> {a.name}
            </b>
            <small>
              {a.cost ? `${ksh(a.cost)} a day · +${Math.round(a.lift * 100)}% people` : 'Free'} · {a.line}
            </small>
          </button>
        ))}
      </div>
    </div>
  );
}

function Team({ def, b, ctx, dispatch }: P) {
  const d = demandOf(def, b, ctx);
  const per = d.capacity / Math.max(1, b.staff);
  const wage = Math.round(def.wage * WAGES[b.wage].mult);
  const need = Math.ceil(d.customers / Math.max(1, per));
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="grid-3">
        <Tile label="Workers" value={`${b.staff} of ${def.staffMax}`} sub={`${ksh(wage)} a day each`} />
        <Tile label="Can serve today" value={`~${Math.round(d.capacity)}`} sub={`~${Math.round(per)} customers a worker`} tone={d.customers > d.capacity * 1.15 ? 'bad' : undefined} />
        <Tile label="Expected today" value={`~${Math.round(d.customers)}`} sub={need > b.staff ? `About ${Math.min(need, def.staffMax)} workers needed` : 'Enough hands'} tone={need > b.staff ? 'bad' : 'good'} />
      </div>
      <div className="row" style={{ gap: 10 }}>
        <p className="section-title" style={{ margin: 0 }}>
          Workers
        </p>
        <span className="stepper">
          <button type="button" aria-label="Let a worker go" disabled={b.staff <= 0} onClick={() => dispatch({ type: 'setStaff', id: def.id, staff: b.staff - 1 })}>
            −
          </button>
          <output>{b.staff}</output>
          <button type="button" aria-label="Hire a worker" disabled={b.staff >= def.staffMax} onClick={() => dispatch({ type: 'setStaff', id: def.id, staff: b.staff + 1 })}>
            +
          </button>
        </span>
        <span className="lead">Hire for busy days, send people home on quiet ones. Every worker is paid at the close of the day.</span>
      </div>
      <p className="section-title">Wages</p>
      <div className="grid-3">
        {WAGES.map(w => (
          <button key={w.id} type="button" className={`choice${b.wage === w.id ? ' is-on' : ''}`} onClick={() => dispatch({ type: 'setWage', id: def.id, wage: w.id })} aria-pressed={b.wage === w.id}>
            <b>
              {w.name} · {ksh(Math.round(def.wage * w.mult))}
            </b>
            <small>{w.line}</small>
          </button>
        ))}
      </div>
      <div className="row">
        <p className="section-title" style={{ margin: 0, width: 90 }}>
          Team morale
        </p>
        <Meter value={b.morale} tone={b.morale < 0.4 ? 'bad' : b.morale > 0.75 ? 'good' : 'yellow'} style={{ flex: 1 }} label="Team morale" />
        <b style={{ fontSize: 10, width: 70, textAlign: 'right' }}>{b.morale < 0.4 ? 'Unhappy' : b.morale > 0.75 ? 'Happy' : 'Okay'}</b>
      </div>
      <p className="lead" style={{ fontSize: 9 }}>
        A happy team serves more customers and serves them better. Low pay saves money today, but the team slows down, customers notice, and people quit.
      </p>
    </div>
  );
}

function Upgrades({ def, b, s, dispatch }: { def: BizDef; b: BizState; s: GameState; dispatch: Dispatch<Action> }) {
  return (
    <div className="col" style={{ gap: 6 }}>
      <p className="lead">Upgrades are paid once and work every day after. Some cost a little to run.</p>
      <div className="grid-3">
        {def.upgrades.map(u => {
          const owned = b.upgrades.includes(u.id);
          const fx = [u.cap && `+${Math.round(u.cap * 100)}% served`, u.footfall && `+${Math.round(u.footfall * 100)}% people`, u.quality && `+${u.quality.toFixed(2)} ★ service`, u.keep && `${Math.round(u.keep * 100)}% less goes off`, u.power && 'works in blackouts', u.security && 'stops thieves', u.manager && 'auto-stocks', u.water && 'no water rationing', u.flood && 'flood-proof stock', u.steady && 'steady prices in a dry spell', u.daily && (u.daily > 0 ? `${ksh(u.daily)}/day to run` : `saves ${ksh(-u.daily)}/day`)].filter(Boolean);
          return (
            <div key={u.id} className={`upg${owned ? ' is-owned' : ''}`}>
              <div className="upg-top">
                <E size={20}>{u.emoji}</E>
                <b>{u.name}</b>
              </div>
              <p>
                {u.does}. <span style={{ color: 'var(--blue)' }}>{fx.join(' · ')}</span>
              </p>
              {owned ? (
                <span className="good" style={{ fontSize: 9.5, fontWeight: 700 }}>
                  ✓ Installed
                </span>
              ) : (
                <Btn size="small" onClick={() => dispatch({ type: 'buyUpgrade', id: def.id, uid: u.id })} disabled={s.cash < u.cost}>
                  Buy · {ksh(u.cost)}
                </Btn>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Books({ def, b }: { def: BizDef; b: BizState }) {
  const h = b.history.slice(-14);
  const last = b.history[b.history.length - 1];
  const max = Math.max(1, ...h.map(r => Math.abs(r.profit)));
  const anyNeg = h.some(r => r.profit < 0);
  const zeroAt = anyNeg ? 50 : 100;
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="grid-4">
        <Tile label="Last 7 days" value={kshSigned(profitOver(b, 7))} tone={profitOver(b, 7) >= 0 ? 'good' : 'bad'} />
        <Tile label="Since opening" value={kshSigned(b.total.profit)} sub={`${b.total.days} days · cost ${ksh(def.open)} to open`} tone={b.total.profit >= 0 ? 'good' : 'bad'} />
        <Tile label="Sales since opening" value={ksh(b.total.revenue)} sub={`${num(b.total.customers)} customers`} />
        <Tile label="Paid back" value={`${Math.max(0, Math.min(100, Math.round((b.total.profit / def.open) * 100)))}%`} sub={<Meter value={b.total.profit / def.open} tone="good" style={{ marginTop: 3 }} />} />
      </div>
      <div className="row" style={{ alignItems: 'stretch', gap: 10 }}>
        <div className="grow col" style={{ gap: 4 }}>
          <p className="section-title">Profit, day by day</p>
          <div className="chart" aria-label="Profit for the last 14 days">
            <span className="zero" style={{ top: `${zeroAt}%` }} />
            {h.length === 0 && <p className="muted" style={{ fontSize: 9, margin: 'auto' }}>Close a day to start the chart.</p>}
            {h.map(r => (
              <div key={r.day} className={`bar${r.profit < 0 ? ' is-neg' : ''}`} title={`Day ${r.day}: ${kshSigned(r.profit)}`}>
                <div style={{ height: `${zeroAt}%`, display: 'flex', alignItems: 'flex-end', width: '100%' }}>{r.profit >= 0 && <i style={{ height: `${(r.profit / max) * 100}%` }} />}</div>
                <div style={{ height: `${100 - zeroAt}%`, width: '100%' }}>{r.profit < 0 && <i style={{ height: `${(-r.profit / max) * 100}%`, display: 'block' }} />}</div>
                <small>{r.day}</small>
              </div>
            ))}
          </div>
        </div>
        <div style={{ width: 230 }} className="col">
          <p className="section-title">Yesterday’s books</p>
          {last ? (
            <table className="table" style={{ borderSpacing: '0 2px' }}>
              <tbody>
                {[
                  ['Sales', last.revenue],
                  ['Stock & supplies used', -last.cogs],
                  ['Went off / stolen', -last.spoiled],
                  ['Wages', -last.wages],
                  ['Rent & running costs', -last.overheads],
                  ['Advertising', -last.ads],
                  ['Fines', -last.fine],
                ]
                  .filter(([k, v]) => v !== 0 || k === 'Sales' || k === 'Wages')
                  .map(([k, v]) => (
                    <tr key={k as string}>
                      <td style={{ padding: '3px 6px' }}>{k}</td>
                      <td className={`num ${(v as number) < 0 ? 'bad' : ''}`} style={{ padding: '3px 6px' }}>
                        {ksh(v as number)}
                      </td>
                    </tr>
                  ))}
                <tr>
                  <td style={{ padding: '3px 6px' }}>
                    <b>Profit</b>
                  </td>
                  <td className={`num ${last.profit >= 0 ? 'good' : 'bad'}`} style={{ padding: '3px 6px' }}>
                    <b>{kshSigned(last.profit)}</b>
                  </td>
                </tr>
              </tbody>
            </table>
          ) : (
            <p className="lead">No days closed yet.</p>
          )}
        </div>
      </div>
      <p className="section-title">Five stars: what makes it a success</p>
      <div className="grid-3">
        {GOALS.map(g => {
          const done = b.goals.includes(g.id);
          return (
            <div key={g.id} className={`goal${done ? ' is-done' : ''}`}>
              <i>{done ? '★' : '☆'}</i>
              <span>
                <b>{g.name}</b>
                <small>{g.line(def)}</small>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
