import { useEffect, useMemo, useRef, useState, type Dispatch } from 'react';
import { bizDef, type BizId, type Product } from '../sim/catalog';
import { priceOf } from '../sim/model';
import { COUNTER_MAX, TIP_STREAK, type Action, type GameState } from '../state';
import { ksh } from '../money';
import { Avatar, customerLook } from '../components/Avatar';
import { Btn, E } from '../components/ui';
import { CloseX, NavBar } from '../components/Nav';

/* The counter: the player serves customers by hand. Each one asks for something (in the town's mix of Swahili,
   Sheng and English); the player puts it on the tray and hands it over. Served right first time, a customer is
   happier (the business's stars feel it at the close) and sometimes leaves a tip. Up to six a business a day. */

const HELLO = ['Habari!', 'Sasa!', 'Mambo!', 'Niaje!', 'Hujambo!', 'Good morning!', 'Karibu!'];
const THANKS = ['Asante sana!', 'Poa, asante!', 'Thank you, see you tomorrow!', 'Wah, fast service!', 'Asante, Mungu akubariki!'];
const WRONG = ['Hapana, that’s not what I asked for…', 'Eh! Check again, please.', 'Wait, I said…'];

interface Order {
  n: number;
  items: Record<string, number>;
  line: string;
}

/** "2 bunches of sukuma wiki", "1 heap of tomatoes", "3 ripe bananas", "10 litres of petrol". */
const MEASURES: Record<string, string> = { bunch: 'bunches', heap: 'heaps', plate: 'plates', cup: 'cups', packet: 'packets', bottle: 'bottles', loaf: 'loaves', bar: 'bars', litre: 'litres', piece: 'pieces', set: 'sets', pair: 'pairs', card: 'cards', token: 'tokens', bag: 'bags', '½ kg': '½ kg', '10 kg': '10 kg' };
export function amountOf(p: Product, n: number) {
  const name = p.name.toLowerCase().replace(/ \(.*\)| [0-9½]+ ?(kg|l)\b/gi, '');
  if (p.unit in MEASURES) return `${n} ${n === 1 ? p.unit : MEASURES[p.unit]} of ${name}`;
  return `${n} ${name}`;
}

const pick = <T,>(xs: T[], r: number) => xs[Math.floor(r * xs.length) % xs.length];

function makeOrder(products: Product[], stock: Record<string, number>, n: number): Order | null {
  const avail = products.filter(p => !p.goods || (stock[p.id] ?? 0) > 0);
  if (!avail.length) return null;
  const r = (k: number) => {
    const x = Math.sin(n * 91.7 + k * 13.1) * 43758.5453;
    return x - Math.floor(x);
  };
  const want = Math.min(avail.length, r(1) < 0.55 ? 1 : 2);
  const chosen: Product[] = [];
  const pool = [...avail];
  for (let i = 0; i < want; i++) {
    // weighted by how popular each thing is
    const total = pool.reduce((a, p) => a + p.share, 0);
    let x = r(2 + i) * total;
    const idx = pool.findIndex(p => (x -= p.share) <= 0);
    chosen.push(pool.splice(Math.max(0, idx), 1)[0]);
  }
  const items: Record<string, number> = {};
  for (const [i, p] of chosen.entries()) {
    const most = p.goods ? Math.min(stock[p.id] ?? 0, p.per <= 3 ? 3 : Math.min(p.per, 20)) : 1;
    let q = p.goods ? Math.max(1, Math.min(most, Math.round(p.per * (0.6 + r(5 + i) * 0.9)))) : 1;
    // fuel is pumped five litres a tap
    if (p.goods && p.per >= 10) q = Math.max(5, Math.floor(Math.min(q, stock[p.id] ?? 0) / 5) * 5);
    if (p.goods && q > (stock[p.id] ?? 0)) continue;
    items[p.id] = q;
  }
  if (!Object.keys(items).length) return null;
  const words = chosen.filter(p => items[p.id]).map(p => (p.goods ? amountOf(p, items[p.id]) : `a ${p.name.toLowerCase().replace(/ \(.*\)/, '')}`));
  const ask = words.length === 1 ? words[0] : `${words[0]} and ${words[1]}`;
  return { n, items, line: `${pick(HELLO, r(9))} ${r(10) < 0.5 ? 'Nipe' : 'I’d like'} ${ask}, please.` };
}

export function Counter({ s, dispatch, id }: { s: GameState; dispatch: Dispatch<Action>; id: BizId }) {
  const def = bizDef(id);
  const b = s.biz[id];
  const seed = useRef(s.seed + s.day * 31 + b.counter.served * 7);
  const [order, setOrder] = useState<Order | null>(() => makeOrder(def.products, b.stock, seed.current));
  const [tray, setTray] = useState<Record<string, number>>({});
  const [mood, setMood] = useState<'ask' | 'wrong' | 'right'>('ask');
  const [said, setSaid] = useState<string>('');
  const [mistake, setMistake] = useState(false);
  const left = COUNTER_MAX - b.counter.served;
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && dispatch({ type: 'close' });
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatch]);

  const bill = useMemo(() => Object.entries(tray).reduce((a, [pid, n]) => a + n * priceOf(def.products.find(p => p.id === pid)!, b), 0), [tray, def, b]);
  const add = (p: Product, d: number) => {
    if (mood === 'right') return;
    const n = Math.max(0, (tray[p.id] ?? 0) + d);
    if (p.goods && n > (b.stock[p.id] ?? 0)) return;
    setTray({ ...tray, [p.id]: n });
    setMood('ask');
  };
  const handOver = () => {
    if (!order) return;
    const keys = new Set([...Object.keys(order.items), ...Object.keys(tray).filter(k => tray[k] > 0)]);
    const right = [...keys].every(k => (order.items[k] ?? 0) === (tray[k] ?? 0));
    if (!right) {
      setMood('wrong');
      setSaid(`${pick(WRONG, Math.random())} ${order.line.replace(/^[^ ]+ /, '')}`);
      setMistake(true);
      return;
    }
    // three right first time in a row: a sure tip, twice the usual
    const inRow = !mistake && ((b.counter.streak ?? 0) + 1) % TIP_STREAK === 0;
    const usual = Math.max(10, Math.round((bill * 0.05) / 10) * 10);
    const tip = mistake ? 0 : inRow ? usual * 2 : Math.random() < 0.5 ? usual : 0;
    setMood('right');
    setSaid(`${pick(THANKS, Math.random())}${tip ? ` Keep ${ksh(tip)} for yourself.` : ''}`);
    dispatch({ type: 'serve', id, items: order.items, right: !mistake, tip });
    timer.current = window.setTimeout(() => {
      seed.current += 17;
      setOrder(left - 1 > 0 ? makeOrder(def.products, { ...b.stock, ...Object.fromEntries(Object.entries(order.items).map(([k, n]) => [k, (b.stock[k] ?? 0) - n])) }, seed.current) : null);
      setTray({});
      setMood('ask');
      setMistake(false);
      setSaid('');
    }, 1300);
  };

  const streak = b.counter.streak ?? 0;
  // a full row stays lit while the customer says thank you
  const pips = mistake ? 0 : streak > 0 && streak % TIP_STREAK === 0 && mood === 'right' ? TIP_STREAK : streak % TIP_STREAK;
  const done = left <= 0 && mood !== 'right';
  const empty = !order && !done;
  return (
    <div className="counter" role="dialog" aria-modal="true" aria-label={`${def.name}: the counter`}>
      <div className="counter-wall" />
      <p className="page-title-bar">
        <E>{def.emoji}</E> {def.name} · <b>The counter</b>
      </p>
      <NavBar onBack={() => dispatch({ type: 'close' })} style={{ right: 62, top: 10 }} />
      <CloseX onClick={() => dispatch({ type: 'close' })} />

      {order && !done && (
        <>
          <div key={order.n} className="counter-cust">
            <Avatar look={customerLook(order.n)} size={150} title="Your customer" />
          </div>
          <p key={`${order.n}-${mood}-${said}`} data-order={JSON.stringify(order.items)} className={`counter-bubble${mood === 'wrong' ? ' is-wrong' : mood === 'right' ? ' is-right' : ''}`} role="status">
            {mood === 'ask' ? order.line : said}
          </p>
        </>
      )}
      {(done || empty) && (
        <div className="sheet" style={{ left: 287, top: 70, width: 300, padding: 16, textAlign: 'center' }}>
          <p style={{ fontSize: 30 }}>
            <E>{done ? '🙌🏾' : '📦'}</E>
          </p>
          <p className="dialog-title" style={{ fontSize: 15 }}>
            {done ? 'That’s the rush done!' : 'Nothing on the shelves'}
          </p>
          <p className="lead" style={{ margin: '6px 0 10px' }}>
            {done ? `You served ${COUNTER_MAX} customers yourself today. Your team serves the rest until closing.` : 'Buy stock first: customers cannot buy what you do not have.'}
          </p>
          <Btn onClick={() => dispatch({ type: 'open', modal: { kind: 'biz', id, tab: done ? 'today' : 'stock' } })}>{done ? 'Back to the business' : 'Buy stock'}</Btn>
        </div>
      )}
      <div className="counter-shelf">
        <div className="counter-goods" aria-hidden="true">
          {def.products.flatMap((p, i) => [0, 1].map(k => <span key={`${p.id}${k}`} className="emoji" style={{ transform: `rotate(${((i * 7 + k * 13) % 20) - 10}deg)` }}>{p.emoji}</span>))}
        </div>
      </div>

      <div className="sheet counter-side" style={{ left: 22 }}>
        <p className="section-title">Today at the counter</p>
        <p style={{ fontSize: 22, fontWeight: 700, color: 'var(--navy)' }}>
          {b.counter.served} <span style={{ fontSize: 11 }}>of {COUNTER_MAX} served</span>
        </p>
        <p className="lead">
          ✓ {b.counter.right} right first time
          <br />
          💵 {ksh(b.counter.revenue)} sales · {ksh(b.counter.tips)} tips
        </p>
        <div className="streak" role="img" aria-label={`${streak} right in a row. ${TIP_STREAK} in a row earns a sure tip.`}>
          {Array.from({ length: TIP_STREAK }, (_, i) => (
            <i key={i} className={i < pips ? 'on' : undefined} />
          ))}
          <span>{pips === TIP_STREAK ? 'Sure tip!' : `${TIP_STREAK - pips} more in a row: a sure tip`}</span>
        </div>
        <p className="lead" style={{ fontSize: 8.5, marginTop: 5 }}>
          Right first time also lifts today’s satisfaction.
        </p>
      </div>

      <div className="sheet counter-side" style={{ right: 22 }}>
        <p className="section-title">The tray</p>
        <div className="col" style={{ gap: 4, minHeight: 66 }}>
          {Object.entries(tray).filter(([, n]) => n > 0).length === 0 && <p className="lead muted">Tap the items below.</p>}
          {Object.entries(tray)
            .filter(([, n]) => n > 0)
            .map(([pid, n]) => {
              const p = def.products.find(x => x.id === pid)!;
              return (
                <div key={pid} className="row" style={{ fontSize: 9.5, fontWeight: 600 }}>
                  <E>{p.emoji}</E>
                  <span className="grow">
                    {n} × {p.name}
                  </span>
                  <button type="button" className="pill-btn" style={{ height: 20, padding: '0 7px' }} onClick={() => add(p, -1)} aria-label={`One less ${p.name}`}>
                    −
                  </button>
                </div>
              );
            })}
        </div>
        <p className="row" style={{ justifyContent: 'space-between', fontSize: 10, fontWeight: 700, margin: '6px 0' }}>
          <span>Bill</span>
          <span>{ksh(bill)}</span>
        </p>
        <Btn onClick={handOver} disabled={!order || done || mood === 'right' || bill <= 0} style={{ width: '100%' }}>
          Hand over ✓
        </Btn>
      </div>

      <div className="counter-items" aria-label="What you sell">
        {def.products.map(p => {
          const have = p.goods ? (b.stock[p.id] ?? 0) - (tray[p.id] ?? 0) : Infinity;
          return (
            <button key={p.id} type="button" className="counter-item" onClick={() => add(p, p.goods && p.per >= 10 ? 5 : 1)} disabled={!order || done || have <= 0 || mood === 'right'}>
              <E>{p.emoji}</E>
              {p.name.length > 16 ? p.name.slice(0, 15) + '…' : p.name}
              <small>
                {ksh(priceOf(p, b))}
                {p.goods ? ` · ${Math.max(0, have)} left` : ''}
              </small>
              {(tray[p.id] ?? 0) > 0 && <em>{tray[p.id]}</em>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
