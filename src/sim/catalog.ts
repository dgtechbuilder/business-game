/* The businesses of Biashara Town: what each one sells, what it costs to open and run, who comes and when.
   Every amount is in Kenyan shillings at small-town prices (a game estimate, rounded). No screens or pictures here,
   so the simulation (sim/model.ts), the save and the checks (scripts/sim-check.mjs) can all use it. */

export type BizId = 'mboga' | 'kibanda' | 'kinyozi' | 'carwash' | 'kitenge' | 'mpesa' | 'boda' | 'nyama' | 'posho' | 'duka' | 'garage' | 'petrol';

export interface Product {
  id: string;
  name: string;
  emoji: string;
  /** what one is: "bunch", "plate", "cut", "litre" */
  unit: string;
  /** KSh a unit: the wholesale price for goods, the supplies used for a service */
  cost: number;
  /** a fair price for one, KSh: what most of the town expects to pay */
  price: number;
  /** the share of customers who want it (a customer can want several things) */
  share: number;
  /** how many a customer who wants it takes */
  per: number;
  /** kept in stock, bought before the day starts (false: a service, its supplies paid as they are used) */
  goods: boolean;
  /** the share of stock left over at night that is lost (goes off, is eaten cold, is thrown away) */
  spoil?: number;
  /** how sharply customers turn away as the price goes above fair (1: gently, 2.5: sharply) */
  elastic: number;
  /** the price is set by someone else (the mobile network's commission, the face value of airtime) */
  fixed?: boolean;
  /** the highest price allowed, as a share of fair (the energy regulator's pump-price cap) */
  max?: number;
}

export interface Upgrade {
  id: string;
  name: string;
  emoji: string;
  cost: number;
  /** what it does, in a few words */
  does: string;
  /** more customers served a worker (0.25 = a quarter more) */
  cap?: number;
  /** better service: satisfaction up (0.3 is a lot) */
  quality?: number;
  /** more people come (0.1 = a tenth more) */
  footfall?: number;
  /** less stock lost overnight (0.5 = half as much) */
  keep?: number;
  /** keeps working in a blackout (a generator or solar) */
  power?: boolean;
  /** stock is safe from thieves */
  security?: boolean;
  /** a manager: buys the stock each morning and runs the counter while you are elsewhere */
  manager?: boolean;
  /** an extra running cost a day once installed */
  daily?: number;
  /** its own water: no rationing surcharge in a dry spell, and car washes keep washing */
  water?: boolean;
  /** raised floor and drainage: floodwater does not spoil the stock */
  flood?: boolean;
  /** buys from a drip-irrigated farm co-op: produce prices stay steady in a dry spell */
  steady?: boolean;
}

export interface BizDef {
  id: BizId;
  name: string;
  /** a short name for labels */
  short: string;
  emoji: string;
  /** what kind of business: shown on the plot */
  kind: string;
  /** one line on how this business works in an African town */
  about: string;
  /** a beginner's tip from Shangazi Neema */
  tip: string;
  /** KSh to open (the plot, the building or stall, the first equipment) */
  open: number;
  /** rent and the county's daily market fee, KSh a day */
  rent: number;
  /** power, water, gas or charcoal, KSh a day */
  utilities: number;
  /** customers a normal day at a fair price and 2.5 stars */
  footfall: number;
  /** customers one worker serves in a day */
  perStaff: number;
  /** a fair day's wage for one worker, KSh */
  wage: number;
  staffStart: number;
  staffMax: number;
  /** needs mains power to work fully (a blackout slows it unless it has a generator or solar) */
  needsPower: boolean;
  /** the week, Monday to Sunday: how busy each day is */
  week: [number, number, number, number, number, number, number];
  /** how busy a rainy day is */
  rain: number;
  /** the town level needed before it can be opened */
  level: number;
  products: Product[];
  upgrades: Upgrade[];
  /** the building's paint, roof and sign colours */
  look: { wall: string; trim: string; roof: string; sign: string; signText: string };
}

const g = (p: Omit<Product, 'goods'>): Product => ({ ...p, goods: true });
const s = (p: Omit<Product, 'goods'>): Product => ({ ...p, goods: false });

const generator = (cost: number): Upgrade => ({ id: 'generator', name: 'Generator', emoji: '🔌', cost, does: 'Keeps working when the power goes', power: true, daily: 60 });
const solar = (cost: number): Upgrade => ({ id: 'solar', name: 'Solar panels & battery', emoji: '☀️', cost, does: 'Works through blackouts, cheaper power', power: true });
const training = (cost: number): Upgrade => ({ id: 'training', name: 'Customer care training', emoji: '🎓', cost, does: 'Friendlier, faster service', quality: 0.35, cap: 0.1 });
const manager = (cost: number, daily: number): Upgrade => ({ id: 'manager', name: 'Hire a manager', emoji: '🧑🏾‍💼', cost, does: 'Buys stock each morning and serves the counter', manager: true, quality: 0.1, daily });
const askari = (cost: number): Upgrade => ({ id: 'askari', name: 'Night askari & grille', emoji: '💂🏾', cost, does: 'Stock safe from thieves', security: true, daily: 80 });
/* climate upgrades: each pays back through dry spells and floods (the climate season, sim/calendar.ts) */
const raintank = (cost: number): Upgrade => ({ id: 'raintank', name: 'Rainwater tank & gutters', emoji: '🛢️', cost, does: 'Own water: no rationing in a dry spell', water: true, daily: -40 });
const drainage = (cost: number): Upgrade => ({ id: 'drainage', name: 'Raised floor & drainage', emoji: '🧱', cost, does: 'Floodwater can’t spoil the stock', flood: true, keep: 0.1 });
const coop = (cost: number): Upgrade => ({ id: 'coop', name: 'Drip-irrigated farm co-op', emoji: '💧', cost, does: 'Steady produce prices in a dry spell', steady: true, quality: 0.1 });

export const BIZ: BizDef[] = [
  {
    id: 'mboga',
    name: 'Mama Mboga Stall',
    short: 'Mama Mboga',
    emoji: '🥬',
    kind: 'Groceries',
    about: 'The roadside vegetable stall every home buys from: sukuma wiki by the bunch, tomatoes and onions by the heap.',
    tip: 'Greens wilt overnight. Buy what today will sell, not more, and keep a little of everything.',
    open: 10000,
    rent: 120,
    utilities: 0,
    footfall: 60,
    perStaff: 75,
    wage: 400,
    staffStart: 1,
    staffMax: 3,
    needsPower: false,
    week: [1, 1.3, 1, 1, 1.3, 1.15, 0.75],
    rain: 0.8,
    level: 0,
    products: [
      g({ id: 'sukuma', name: 'Sukuma wiki', emoji: '🥬', unit: 'bunch', cost: 12, price: 20, share: 0.55, per: 2, spoil: 0.4, elastic: 1.8 }),
      g({ id: 'tomato', name: 'Tomatoes', emoji: '🍅', unit: 'heap', cost: 30, price: 50, share: 0.5, per: 1, spoil: 0.25, elastic: 1.7 }),
      g({ id: 'onion', name: 'Onions', emoji: '🧅', unit: 'heap', cost: 25, price: 40, share: 0.35, per: 1, spoil: 0.04, elastic: 1.6 }),
      g({ id: 'banana', name: 'Ripe bananas', emoji: '🍌', unit: 'banana', cost: 7, price: 12, share: 0.25, per: 3, spoil: 0.3, elastic: 1.5 }),
      g({ id: 'avocado', name: 'Avocados', emoji: '🥑', unit: 'avocado', cost: 10, price: 20, share: 0.2, per: 2, spoil: 0.15, elastic: 1.5 }),
    ],
    upgrades: [
      { id: 'umbrella', name: 'Big shade umbrella', emoji: '⛱️', cost: 2500, does: 'Greens stay fresh, shoppers stop', keep: 0.35, footfall: 0.05 },
      { id: 'scale', name: 'Weighing scale', emoji: '⚖️', cost: 3500, does: 'Fair measures: trusted by the town', quality: 0.3 },
      { id: 'coolbox', name: 'Evaporative cooler (zeer pot)', emoji: '🏺', cost: 6000, does: 'Half as much goes off overnight', keep: 0.5 },
      { id: 'mpesaTill', name: 'Lipa na M-Pesa till', emoji: '📲', cost: 1500, does: 'Customers pay by phone: more sales', footfall: 0.08 },
      coop(4000),
      drainage(3000),
      training(3000),
      manager(8000, 350),
    ],
    look: { wall: '#2f74e0', trim: '#ffc61a', roof: '#ffc61a', sign: '#0a2557', signText: '#ffc61a' },
  },
  {
    id: 'kibanda',
    name: 'Mama Ntilie Kitchen',
    short: 'Kibanda',
    emoji: '🍲',
    kind: 'Food',
    about: 'A kibanda that feeds the town’s workers: chapati, ugali na sukuma, githeri and hot chai, cooked fresh each morning.',
    tip: 'Cooked food does not keep. Count how many plates sold yesterday and cook close to that.',
    open: 35000,
    rent: 250,
    utilities: 300,
    footfall: 70,
    perStaff: 40,
    wage: 450,
    staffStart: 2,
    staffMax: 4,
    needsPower: false,
    week: [1.1, 1.1, 1.1, 1.1, 1.15, 0.9, 0.6],
    rain: 1.05,
    level: 1,
    products: [
      g({ id: 'chapati', name: 'Chapati', emoji: '🫓', unit: 'chapati', cost: 13, price: 25, share: 0.5, per: 2, spoil: 0.9, elastic: 1.8 }),
      g({ id: 'ugali', name: 'Ugali na sukuma', emoji: '🍛', unit: 'plate', cost: 50, price: 100, share: 0.45, per: 1, spoil: 0.9, elastic: 1.6 }),
      g({ id: 'githeri', name: 'Githeri', emoji: '🫘', unit: 'plate', cost: 40, price: 80, share: 0.3, per: 1, spoil: 0.6, elastic: 1.6 }),
      g({ id: 'mandazi', name: 'Mandazi', emoji: '🥯', unit: 'mandazi', cost: 5, price: 10, share: 0.4, per: 3, spoil: 0.5, elastic: 1.9 }),
      s({ id: 'chai', name: 'Chai', emoji: '☕', unit: 'cup', cost: 9, price: 20, share: 0.6, per: 1, elastic: 1.7 }),
    ],
    upgrades: [
      { id: 'benches', name: 'Benches under a shade', emoji: '🪑', cost: 6000, does: 'Room to sit: more customers', footfall: 0.12 },
      { id: 'gasjiko', name: 'Gas cooker (jiko)', emoji: '🔥', cost: 9000, does: 'Cooks faster than charcoal', cap: 0.3 },
      { id: 'fridge', name: 'Solar fridge', emoji: '🧊', cost: 18000, does: 'Leftovers keep for tomorrow', keep: 0.55 },
      { id: 'hygiene', name: 'Tiles, sink & health certificate', emoji: '🧼', cost: 12000, does: 'Clean kitchen, passes inspection', quality: 0.4 },
      raintank(8000),
      drainage(5000),
      training(4000),
      manager(10000, 450),
    ],
    look: { wall: '#ffc61a', trim: '#1552b8', roof: '#1552b8', sign: '#1552b8', signText: '#ffffff' },
  },
  {
    id: 'kinyozi',
    name: 'Kinyozi & Salon',
    short: 'Kinyozi',
    emoji: '💈',
    kind: 'Barber & salon',
    about: 'Clippers buzzing, music on, the painted board of hairstyles outside: cuts and shaves on one side, braids and wash-and-set on the other.',
    tip: 'Each chair serves about a dozen people a day. Weekends fill up: have enough barbers on Friday and Saturday.',
    open: 55000,
    rent: 350,
    utilities: 220,
    footfall: 20,
    perStaff: 12,
    wage: 550,
    staffStart: 2,
    staffMax: 5,
    needsPower: true,
    week: [0.7, 0.7, 0.8, 0.9, 1.2, 1.7, 0.95],
    rain: 0.85,
    level: 1,
    products: [
      s({ id: 'cut', name: 'Haircut', emoji: '💇🏾‍♂️', unit: 'cut', cost: 15, price: 200, share: 0.5, per: 1, elastic: 1.4 }),
      s({ id: 'shave', name: 'Shave & beard', emoji: '🪒', unit: 'shave', cost: 10, price: 150, share: 0.2, per: 1, elastic: 1.4 }),
      s({ id: 'braids', name: 'Braids', emoji: '👩🏾‍🦱', unit: 'head', cost: 350, price: 1200, share: 0.12, per: 1, elastic: 1.7 }),
      s({ id: 'wash', name: 'Wash & set', emoji: '🧴', unit: 'head', cost: 70, price: 450, share: 0.15, per: 1, elastic: 1.5 }),
      s({ id: 'kids', name: 'Kids’ cut', emoji: '🧒🏾', unit: 'cut', cost: 10, price: 100, share: 0.18, per: 1, elastic: 1.5 }),
    ],
    upgrades: [
      { id: 'chair', name: 'Second barber chair', emoji: '💺', cost: 12000, does: 'Barbers work faster', cap: 0.35 },
      { id: 'board', name: 'Painted hairstyle board', emoji: '🎨', cost: 3000, does: 'Passers-by see the styles', footfall: 0.12 },
      { id: 'sterilizer', name: 'UV steriliser', emoji: '🧫', cost: 7000, does: 'Clean tools: trusted, passes inspection', quality: 0.35 },
      { id: 'tv', name: 'TV with the football on', emoji: '📺', cost: 15000, does: 'People wait happily, and come back', quality: 0.25, footfall: 0.08 },
      solar(30000),
      raintank(8000),
      training(5000),
      manager(12000, 500),
    ],
    look: { wall: '#ffffff', trim: '#1552b8', roof: '#2f74e0', sign: '#ffc61a', signText: '#0a2557' },
  },
  {
    id: 'carwash',
    name: 'Splash Car Wash',
    short: 'Car wash',
    emoji: '🚗',
    kind: 'Car wash',
    about: 'Buckets, a hose and hard work by the main road: matatus, bodas and the doctor’s car all come for a shine.',
    tip: 'Nobody washes a car in the rain. Keep the team small on wet days and busy on sunny weekends.',
    open: 60000,
    rent: 300,
    utilities: 350,
    footfall: 18,
    perStaff: 9,
    wage: 500,
    staffStart: 2,
    staffMax: 6,
    needsPower: false,
    week: [0.75, 0.75, 0.8, 0.9, 1.1, 1.6, 1.45],
    rain: 0.3,
    level: 2,
    products: [
      s({ id: 'body', name: 'Body wash', emoji: '🚙', unit: 'car', cost: 30, price: 300, share: 0.55, per: 1, elastic: 1.6 }),
      s({ id: 'full', name: 'Full wash & vacuum', emoji: '✨', unit: 'car', cost: 60, price: 600, share: 0.25, per: 1, elastic: 1.6 }),
      s({ id: 'engine', name: 'Engine wash', emoji: '🔧', unit: 'car', cost: 80, price: 500, share: 0.08, per: 1, elastic: 1.5 }),
      s({ id: 'boda', name: 'Boda wash', emoji: '🏍️', unit: 'bike', cost: 15, price: 100, share: 0.3, per: 1, elastic: 1.7 }),
      s({ id: 'carpet', name: 'Carpet & mat clean', emoji: '🧽', unit: 'carpet', cost: 120, price: 800, share: 0.06, per: 1, elastic: 1.5 }),
    ],
    upgrades: [
      { id: 'washer', name: 'Pressure washer', emoji: '💦', cost: 25000, does: 'Each car takes half the time', cap: 0.5, daily: 50 },
      { id: 'tank', name: 'Water tank & borehole hook-up', emoji: '🛢️', cost: 18000, does: 'Water is cheaper, never runs out', quality: 0.15, daily: -150, water: true },
      { id: 'vacuum', name: 'Vacuum cleaner', emoji: '🌀', cost: 9000, does: 'Spotless insides: happier drivers', quality: 0.3 },
      { id: 'shade', name: 'Shade & waiting bench', emoji: '⛱️', cost: 6000, does: 'Drivers wait and come back', footfall: 0.12 },
      training(5000),
      manager(12000, 500),
    ],
    look: { wall: '#1552b8', trim: '#ffffff', roof: '#ffc61a', sign: '#ffffff', signText: '#1552b8' },
  },
  {
    id: 'kitenge',
    name: 'Kitenge & Ankara House',
    short: 'Fashion',
    emoji: '👗',
    kind: 'Fashion store',
    about: 'Bright wax-print kitenge and Ankara: ready-made dresses and shirts on the rail, a tailor at the machine for custom fits and school uniforms.',
    tip: 'Fabric does not go off, but money sitting on the rail is money you cannot use. Weddings and school openings sell out.',
    open: 80000,
    rent: 450,
    utilities: 150,
    footfall: 9,
    perStaff: 8,
    wage: 550,
    staffStart: 2,
    staffMax: 5,
    needsPower: false,
    week: [0.8, 0.8, 0.9, 0.9, 1.1, 1.7, 0.9],
    rain: 0.8,
    level: 2,
    products: [
      g({ id: 'dress', name: 'Kitenge dress', emoji: '👗', unit: 'dress', cost: 900, price: 1800, share: 0.3, per: 1, elastic: 1.5 }),
      g({ id: 'shirt', name: 'Ankara shirt', emoji: '👔', unit: 'shirt', cost: 600, price: 1200, share: 0.28, per: 1, elastic: 1.5 }),
      g({ id: 'leso', name: 'Kanga / leso', emoji: '🧣', unit: 'pair', cost: 250, price: 500, share: 0.3, per: 1, elastic: 1.6 }),
      g({ id: 'uniform', name: 'School uniform', emoji: '🎒', unit: 'set', cost: 700, price: 1300, share: 0.15, per: 1, elastic: 1.3 }),
      s({ id: 'tailor', name: 'Tailored outfit', emoji: '🧵', unit: 'outfit', cost: 1300, price: 3500, share: 0.1, per: 1, elastic: 1.4 }),
    ],
    upgrades: [
      { id: 'machine', name: 'Electric sewing machine', emoji: '🪡', cost: 22000, does: 'The tailor works twice as fast', cap: 0.4 },
      { id: 'mannequins', name: 'Mannequins in the window', emoji: '🧍🏾‍♀️', cost: 8000, does: 'Outfits sell themselves', footfall: 0.15 },
      { id: 'whatsapp', name: 'WhatsApp & Instagram catalogue', emoji: '📱', cost: 5000, does: 'Orders from the whole county', footfall: 0.15 },
      { id: 'mirror', name: 'Changing room & big mirror', emoji: '🪞', cost: 7000, does: 'Try it on: happier buyers', quality: 0.35 },
      askari(9000),
      drainage(6000),
      training(6000),
      manager(14000, 550),
    ],
    look: { wall: '#ffc61a', trim: '#0a2557', roof: '#0a2557', sign: '#0a2557', signText: '#ffc61a' },
  },
  {
    id: 'mpesa',
    name: 'Mobile Money Agent',
    short: 'M-money',
    emoji: '📲',
    kind: 'Mobile money & airtime',
    about: 'The small booth where the town sends, deposits and withdraws mobile money, buys airtime and tokens for the power meter. The agent earns a commission on every transaction.',
    tip: 'Commission is small but steady. Being trusted and open every day matters more than anything.',
    open: 50000,
    rent: 200,
    utilities: 80,
    footfall: 120,
    perStaff: 110,
    wage: 500,
    staffStart: 1,
    staffMax: 3,
    needsPower: false,
    week: [1.2, 1, 1, 1, 1.25, 1.1, 0.6],
    rain: 0.95,
    level: 2,
    products: [
      s({ id: 'withdraw', name: 'Withdrawal (commission)', emoji: '💵', unit: 'withdrawal', cost: 0, price: 35, share: 0.45, per: 1, elastic: 2.2, fixed: true }),
      s({ id: 'deposit', name: 'Deposit (commission)', emoji: '🏦', unit: 'deposit', cost: 0, price: 25, share: 0.35, per: 1, elastic: 2.2, fixed: true }),
      g({ id: 'airtime', name: 'Airtime scratch card', emoji: '📶', unit: 'card', cost: 95, price: 100, share: 0.35, per: 1, elastic: 2.5, fixed: true }),
      g({ id: 'token', name: 'Power token', emoji: '⚡', unit: 'token', cost: 190, price: 200, share: 0.2, per: 1, elastic: 2.5, fixed: true }),
      s({ id: 'bills', name: 'School fees & bills', emoji: '🧾', unit: 'payment', cost: 0, price: 50, share: 0.12, per: 1, elastic: 2, fixed: true }),
    ],
    upgrades: [
      { id: 'float', name: 'Bigger cash float', emoji: '💰', cost: 30000, does: 'Never turn a withdrawal away', cap: 0.3, quality: 0.2 },
      { id: 'safe', name: 'Steel safe & CCTV', emoji: '🔒', cost: 15000, does: 'Safe from thieves, trusted', security: true, quality: 0.2 },
      { id: 'secondLine', name: 'Second line (bank agent)', emoji: '🏧', cost: 20000, does: 'Bank deposits too: more customers', footfall: 0.2 },
      training(3000),
      manager(10000, 450),
    ],
    look: { wall: '#2f74e0', trim: '#ffc61a', roof: '#0a2557', sign: '#ffc61a', signText: '#0a2557' },
  },
  {
    id: 'boda',
    name: 'Boda Boda Stage',
    short: 'Boda boda',
    emoji: '🏍️',
    kind: 'Motorbike taxis',
    about: 'Your own bikes and riders at the stage by the roundabout: quick rides to the market, the school and the farms. Every rider is a worker; every bike needs fuel.',
    tip: 'Rain and matatu strikes are good days for bodas. Helmets and reflectors keep riders safe and trusted.',
    open: 90000,
    rent: 150,
    utilities: 700,
    footfall: 70,
    perStaff: 24,
    wage: 500,
    staffStart: 2,
    staffMax: 6,
    needsPower: false,
    week: [1.2, 1.1, 1.1, 1.1, 1.2, 1, 0.7],
    rain: 1.3,
    level: 3,
    products: [
      s({ id: 'short', name: 'Short ride (in town)', emoji: '🏍️', unit: 'ride', cost: 20, price: 70, share: 0.6, per: 1, elastic: 1.8 }),
      s({ id: 'long', name: 'Long ride (to the farms)', emoji: '🛣️', unit: 'ride', cost: 60, price: 200, share: 0.25, per: 1, elastic: 1.7 }),
      s({ id: 'parcel', name: 'Parcel delivery', emoji: '📦', unit: 'parcel', cost: 25, price: 120, share: 0.2, per: 1, elastic: 1.6 }),
      s({ id: 'market', name: 'Market-day load', emoji: '🧺', unit: 'load', cost: 40, price: 150, share: 0.1, per: 1, elastic: 1.6 }),
    ],
    upgrades: [
      { id: 'bike', name: 'Another motorbike', emoji: '🛵', cost: 120000, does: 'One more rider on the road', cap: 0.35, daily: 150 },
      { id: 'helmets', name: 'Helmets & reflector vests', emoji: '🪖', cost: 6000, does: 'Safe riders: trusted by parents', quality: 0.4 },
      { id: 'app', name: 'Ride-booking WhatsApp line', emoji: '📞', cost: 4000, does: 'Customers call ahead', footfall: 0.15 },
      { id: 'insurance', name: 'Insurance & licences', emoji: '📄', cost: 15000, does: 'No trouble with the traffic police', quality: 0.25 },
      training(5000),
      manager(12000, 500),
    ],
    look: { wall: '#ffc61a', trim: '#2f74e0', roof: '#2f74e0', sign: '#2f74e0', signText: '#ffffff' },
  },
  {
    id: 'nyama',
    name: 'Nyama Choma Joint',
    short: 'Nyama choma',
    emoji: '🍖',
    kind: 'Grill & drinks',
    about: 'Goat ribs roasting slow over charcoal, kachumbari on the side, music and football on a Friday night: the town’s weekend spot.',
    tip: 'Weekends make the money here. Meat bought on Monday is gone by Friday: buy before the weekend.',
    open: 70000,
    rent: 400,
    utilities: 350,
    footfall: 42,
    perStaff: 22,
    wage: 500,
    staffStart: 2,
    staffMax: 5,
    needsPower: false,
    week: [0.55, 0.6, 0.7, 0.8, 1.5, 1.8, 1.35],
    rain: 0.75,
    level: 3,
    products: [
      g({ id: 'goat', name: 'Nyama choma (½ kg)', emoji: '🍖', unit: '½ kg', cost: 280, price: 500, share: 0.6, per: 1, spoil: 0.35, elastic: 1.5 }),
      g({ id: 'mutura', name: 'Mutura', emoji: '🌭', unit: 'piece', cost: 30, price: 60, share: 0.35, per: 2, spoil: 0.5, elastic: 1.7 }),
      g({ id: 'kachumbari', name: 'Kachumbari & ugali', emoji: '🥗', unit: 'plate', cost: 40, price: 100, share: 0.5, per: 1, spoil: 0.8, elastic: 1.6 }),
      g({ id: 'soda', name: 'Soda', emoji: '🥤', unit: 'bottle', cost: 45, price: 70, share: 0.6, per: 1, spoil: 0, elastic: 2 }),
    ],
    upgrades: [
      { id: 'grill', name: 'Big double grill', emoji: '🔥', cost: 15000, does: 'Roasts twice as much meat', cap: 0.4 },
      { id: 'freezer', name: 'Chest freezer', emoji: '🧊', cost: 35000, does: 'Meat keeps all week', keep: 0.75, daily: 60 },
      { id: 'tents', name: 'Tents, tables & lights', emoji: '⛺', cost: 12000, does: 'More seats, open late', footfall: 0.15 },
      { id: 'sound', name: 'Sound system & big screen', emoji: '🔊', cost: 25000, does: 'Football nights fill up', footfall: 0.15, quality: 0.15 },
      generator(20000),
      raintank(9000),
      training(5000),
      manager(14000, 550),
    ],
    look: { wall: '#0a2557', trim: '#ffc61a', roof: '#ffc61a', sign: '#ffc61a', signText: '#0a2557' },
  },
  {
    id: 'posho',
    name: 'Posho Mill',
    short: 'Posho mill',
    emoji: '🌽',
    kind: 'Maize milling',
    about: 'Farmers bring their maize and leave with fresh flour for ugali. The mill charges by the kilo and also sells its own sifted unga.',
    tip: 'The mill needs power. When the power goes, so do the customers: a generator pays for itself.',
    open: 120000,
    rent: 300,
    utilities: 900,
    footfall: 55,
    perStaff: 35,
    wage: 500,
    staffStart: 2,
    staffMax: 4,
    needsPower: true,
    week: [1, 1.15, 1, 1, 1.15, 1.25, 0.5],
    rain: 1,
    level: 3,
    products: [
      s({ id: 'mill', name: 'Milling (per 10 kg)', emoji: '⚙️', unit: '10 kg', cost: 25, price: 100, share: 0.75, per: 2, elastic: 1.6 }),
      g({ id: 'unga', name: 'Fresh unga 2 kg', emoji: '🌾', unit: 'packet', cost: 120, price: 170, share: 0.4, per: 1, spoil: 0.02, elastic: 2 }),
      g({ id: 'bran', name: 'Maize bran (animal feed)', emoji: '🐄', unit: 'bag', cost: 300, price: 450, share: 0.1, per: 1, spoil: 0.01, elastic: 1.7 }),
    ],
    upgrades: [
      { id: 'huller', name: 'Dehuller', emoji: '🌀', cost: 40000, does: 'Fine, white flour: town prefers it', quality: 0.35, cap: 0.15 },
      { id: 'packing', name: 'Branded packaging', emoji: '🏷️', cost: 10000, does: 'Your own unga brand sells more', footfall: 0.12 },
      generator(45000),
      solar(90000),
      askari(9000),
      coop(15000),
      drainage(10000),
      training(5000),
      manager(14000, 550),
    ],
    look: { wall: '#ffffff', trim: '#ffc61a', roof: '#1552b8', sign: '#1552b8', signText: '#ffc61a' },
  },
  {
    id: 'duka',
    name: 'Duka Kubwa Supermarket',
    short: 'Supermarket',
    emoji: '🛒',
    kind: 'Supermarket',
    about: 'Aisles of unga, sugar, cooking oil, bread, milk and soap: the town’s one-stop shop, with a queue at the till on payday.',
    tip: 'A supermarket lives on many small margins. An empty shelf sends the customer to the next duka for good.',
    open: 250000,
    rent: 1200,
    utilities: 800,
    footfall: 260,
    perStaff: 55,
    wage: 550,
    staffStart: 4,
    staffMax: 8,
    needsPower: true,
    week: [0.9, 0.9, 0.9, 0.95, 1.1, 1.45, 1.05],
    rain: 0.95,
    level: 4,
    products: [
      g({ id: 'unga', name: 'Maize flour 2 kg', emoji: '🌾', unit: 'packet', cost: 150, price: 180, share: 0.45, per: 1, spoil: 0, elastic: 2.4 }),
      g({ id: 'sugar', name: 'Sugar 1 kg', emoji: '🍬', unit: 'packet', cost: 145, price: 175, share: 0.3, per: 1, spoil: 0, elastic: 2.4 }),
      g({ id: 'oil', name: 'Cooking oil 1 L', emoji: '🫗', unit: 'bottle', cost: 300, price: 360, share: 0.25, per: 1, spoil: 0, elastic: 2.2 }),
      g({ id: 'bread', name: 'Bread', emoji: '🍞', unit: 'loaf', cost: 55, price: 70, share: 0.4, per: 1, spoil: 0.5, elastic: 2.2 }),
      g({ id: 'milk', name: 'Milk ½ L', emoji: '🥛', unit: 'packet', cost: 50, price: 65, share: 0.45, per: 2, spoil: 0.6, elastic: 2.2 }),
      g({ id: 'soap', name: 'Bar soap', emoji: '🧼', unit: 'bar', cost: 90, price: 120, share: 0.25, per: 1, spoil: 0, elastic: 2 }),
    ],
    upgrades: [
      { id: 'till', name: 'Second till & card machine', emoji: '🧾', cost: 40000, does: 'Shorter queues', cap: 0.35 },
      { id: 'fridges', name: 'Display fridges', emoji: '🧊', cost: 60000, does: 'Milk and bread keep longer', keep: 0.6, daily: 120 },
      { id: 'shelves', name: 'New shelves & lights', emoji: '💡', cost: 45000, does: 'Brighter, easier to shop', quality: 0.3, footfall: 0.08 },
      { id: 'loyalty', name: 'Loyalty card', emoji: '💳', cost: 25000, does: 'Regulars come back', footfall: 0.15 },
      generator(70000),
      askari(15000),
      drainage(12000),
      training(12000),
      manager(25000, 900),
    ],
    look: { wall: '#1552b8', trim: '#ffc61a', roof: '#0a2557', sign: '#ffc61a', signText: '#0a2557' },
  },
  {
    id: 'garage',
    name: 'Jua Kali Garage',
    short: 'Garage',
    emoji: '🔧',
    kind: 'Car repair',
    about: 'Under the hot sun (jua kali) the town’s fundis fix anything: punctures, brakes, oil changes and engines that will not start.',
    tip: 'A good fundi is worth a good wage. Customers come back to the garage they trust, and spare parts eat the margin if you guess.',
    open: 180000,
    rent: 500,
    utilities: 400,
    footfall: 9,
    perStaff: 5,
    wage: 800,
    staffStart: 2,
    staffMax: 7,
    needsPower: true,
    week: [1.25, 1.1, 1, 1, 1, 1, 0.4],
    rain: 1.15,
    level: 4,
    products: [
      s({ id: 'puncture', name: 'Puncture repair', emoji: '🛞', unit: 'tyre', cost: 50, price: 300, share: 0.35, per: 1, elastic: 1.5 }),
      s({ id: 'oil', name: 'Oil change & service', emoji: '🛢️', cost: 1800, unit: 'car', price: 3500, share: 0.35, per: 1, elastic: 1.4 }),
      s({ id: 'brakes', name: 'Brake pads', emoji: '🛑', unit: 'car', cost: 2200, price: 4500, share: 0.15, per: 1, elastic: 1.3 }),
      s({ id: 'engine', name: 'Engine repair', emoji: '⚙️', unit: 'job', cost: 5000, price: 12000, share: 0.08, per: 1, elastic: 1.2 }),
      s({ id: 'weld', name: 'Welding & body work', emoji: '👨🏾‍🏭', unit: 'job', cost: 900, price: 2500, share: 0.12, per: 1, elastic: 1.4 }),
    ],
    upgrades: [
      { id: 'jack', name: 'Hydraulic jack & ramp', emoji: '🏗️', cost: 45000, does: 'Fundis work much faster', cap: 0.35 },
      { id: 'scanner', name: 'Diagnostic scanner', emoji: '💻', cost: 60000, does: 'Finds the fault first time', quality: 0.4, cap: 0.1 },
      { id: 'parts', name: 'Spare parts store', emoji: '🔩', cost: 50000, does: 'Parts on hand: no waiting', footfall: 0.15, quality: 0.1 },
      { id: 'compressor', name: 'Air compressor', emoji: '🌬️', cost: 25000, does: 'Tyres and spraying, faster', cap: 0.15, footfall: 0.05 },
      generator(55000),
      askari(12000),
      training(10000),
      manager(20000, 800),
    ],
    look: { wall: '#ffffff', trim: '#1552b8', roof: '#1552b8', sign: '#0a2557', signText: '#ffc61a' },
  },
  {
    id: 'petrol',
    name: 'Biashara Petrol Station',
    short: 'Petrol station',
    emoji: '⛽',
    kind: 'Petrol station',
    about: 'Pumps under a bright canopy on the highway: petrol for the matatus and bodas, diesel for the lorries and tractors, paraffin for the town’s lamps.',
    tip: 'Fuel margins are thin and the pump price is set by the regulator: sell more litres, keep the tanks full, and be honest at the pump.',
    open: 600000,
    rent: 2500,
    utilities: 1200,
    footfall: 140,
    perStaff: 45,
    wage: 600,
    staffStart: 4,
    staffMax: 8,
    needsPower: true,
    week: [1, 1, 1, 1, 1.1, 1.15, 0.9],
    rain: 0.95,
    level: 5,
    products: [
      g({ id: 'petrol', name: 'Petrol', emoji: '⛽', unit: 'litre', cost: 172, price: 185, share: 0.65, per: 12, spoil: 0, elastic: 3, max: 1.03 }),
      g({ id: 'diesel', name: 'Diesel', emoji: '🚛', unit: 'litre', cost: 160, price: 172, share: 0.35, per: 30, spoil: 0, elastic: 3, max: 1.03 }),
      g({ id: 'paraffin', name: 'Paraffin', emoji: '🪔', unit: 'litre', cost: 140, price: 160, share: 0.12, per: 3, spoil: 0, elastic: 2.5, max: 1.03 }),
      g({ id: 'motoroil', name: 'Motor oil 1 L', emoji: '🛢️', unit: 'bottle', cost: 650, price: 900, share: 0.06, per: 1, spoil: 0, elastic: 1.8 }),
      s({ id: 'air', name: 'Air & water', emoji: '🌬️', unit: 'car', cost: 0, price: 20, share: 0.2, per: 1, elastic: 2 }),
    ],
    upgrades: [
      { id: 'pump', name: 'Extra pump island', emoji: '⛽', cost: 180000, does: 'No queue at the pumps', cap: 0.4 },
      { id: 'shop', name: 'Forecourt shop', emoji: '🏪', cost: 120000, does: 'Drivers stop for snacks too', footfall: 0.12, quality: 0.15 },
      { id: 'canopyLights', name: 'Bright canopy lights', emoji: '💡', cost: 40000, does: 'Open late: night traffic', footfall: 0.1 },
      { id: 'calibrate', name: 'Weights & measures seal', emoji: '✅', cost: 25000, does: 'Honest pumps: trusted by drivers', quality: 0.4 },
      generator(90000),
      askari(18000),
      training(15000),
      manager(30000, 1000),
    ],
    look: { wall: '#ffffff', trim: '#1552b8', roof: '#ffc61a', sign: '#1552b8', signText: '#ffc61a' },
  },
];

export const BIZ_IDS = BIZ.map(b => b.id);
const byId = new Map(BIZ.map(b => [b.id, b]));
export const bizDef = (id: BizId) => byId.get(id)!;
export const productOf = (id: BizId, pid: string) => bizDef(id).products.find(p => p.id === pid)!;
export const upgradeOf = (id: BizId, uid: string) => bizDef(id).upgrades.find(u => u.id === uid);

/** Advertising, from free to loud: what it costs a day and how many more people come. */
export const ADS = [
  { id: 0, name: 'No advertising', emoji: '🤫', cost: 0, lift: 0, line: 'Word of mouth only' },
  { id: 1, name: 'Posters & flyers', emoji: '📜', cost: 150, lift: 0.08, line: 'On every pole in town' },
  { id: 2, name: 'WhatsApp groups & status', emoji: '💬', cost: 400, lift: 0.16, line: 'Chamas, churches and estates' },
  { id: 3, name: 'Loudspeaker & local radio', emoji: '📣', cost: 1200, lift: 0.3, line: 'The whole town hears it' },
] as const;

/** Wages: below fair, fair, or generous (a share of the fair wage). */
export const WAGES = [
  { id: 0, name: 'Low', mult: 0.75, line: 'Saves money; the team grumbles and may leave' },
  { id: 1, name: 'Fair', mult: 1, line: 'The going rate in town' },
  { id: 2, name: 'Generous', mult: 1.3, line: 'A happy team works harder and stays' },
] as const;
