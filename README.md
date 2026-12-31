# Business Game · Biashara Town

*Biashara* means **business** in Swahili.

A business game for young Africans who run a business or want to, played on a landscape phone. The player inherits
a **Mama Mboga** vegetable stall on the main road of **Biashara Town** from their aunt, Shangazi Neema, and grows a
whole street of uniquely African businesses: a kibanda, a kinyozi and salon, a car wash, a kitenge and Ankara fashion
house, a mobile money agent, a boda boda stage, a nyama choma joint, a posho mill, a supermarket, a jua kali garage
and the petrol station. **The main flow is making every one of them successful and profitable**: buy the right
stock, price it fairly, match the team to the crowd, pay people well, serve customers, read the day's news and the
books, and invest in the upgrades that pay back.

The game is built in React + TypeScript with the same structure, stage and art direction as
[TemoLima](https://github.com/dgtechbuilder/limagame) (the farming game it is modelled on): an 874 × 402 landscape
stage scaled to the screen, a toon-shaded three.js world as the home screen, pages with sections down the left,
Back · Menu · Home navigation on every screen, page addresses, a reducer-and-localStorage save, and Playwright
play-tests. Its colours are **blue and yellow**.

![Biashara Town: the street, the HUD and Shangazi Neema's hint](docs/town.webp)

---

## Contents

- [What a player does](#what-a-player-does)
- [The businesses](#the-businesses)
- [How a business day works](#how-a-business-day-works)
- [Making a business a success: the five stars](#making-a-business-a-success-the-five-stars)
- [The town: news, weather, the SACCO](#the-town-news-weather-the-sacco)
- [Screens](#screens)
- [Design](#design)
- [Game controllers](#game-controllers)
- [Lighting looks](#lighting-looks)
- [Run it locally](#run-it-locally)
- [Deploy](#deploy)
- [Play offline and install to the home screen](#play-offline-and-install-to-the-home-screen)
- [Analytics](#analytics)
- [Project structure](#project-structure)
- [Tests and the balance check](#tests-and-the-balance-check)
- [Assumptions and open decisions](#assumptions-and-open-decisions)

---

## What a player does

| When | What happens |
| --- | --- |
| **0:00** | Names the owner (or taps *Wanjiku*, *Otieno*, *Kofi*, *Amina*…) and picks a look. |
| **0:10** | **The story so far**, three short pages: Shangazi Neema hands over her Mama Mboga stall and KSh 20,000, and explains the goal: make every business a success. |
| **0:30** | **Biashara Town** opens: a 3D street with a clock-tower roundabout, matatus, bodas and people. Neema's hint says: tap your stall and buy today's stock. |
| **1:00** | Buys sukuma wiki, tomatoes and onions at today's wholesale price, checks the prices, then **serves customers at the counter** by hand ("Habari! Nipe 2 bunches of sukuma wiki…"). |
| **2:00** | **Closes the day**: the report shows customers served, sales, costs, profit, reputation and the first stars. The next morning starts with **Biashara Daily**, the town paper. |
| **Day 2 →** | Opens a second business, saving up or borrowing from the **SACCO**. |
| **Every day** | Reads the paper (weather, market day, payday, power cuts, big orders, the county inspector, thieves, a rival), stocks each business, adjusts prices, workers and wages, buys upgrades, serves at the counter, closes the day. |
| **Every week** | Earns stars, raises the **town level**, and unlocks bigger plots, up to the petrol station at level 5. |

![The first screen: name the owner, pick a look](docs/first-session.webp)

## The businesses

Twelve plots, six on the main road and six on Soko Road. Each business has its own products or services, costs,
crowd and week (`src/sim/catalog.ts`). Prices are small-town Kenyan shillings, rounded (a game estimate).

| Business | Sells | To open | Level | What makes it tick |
| --- | --- | --- | --- | --- |
| 🥬 **Mama Mboga Stall** | Sukuma wiki, tomatoes, onions, bananas, avocados | KSh 10,000 (given) | 1 | Greens wilt overnight: buy what today sells. Market days (Tue, Fri) are busy. |
| 🍲 **Mama Ntilie Kitchen** (kibanda) | Chapati, ugali na sukuma, githeri, mandazi, chai | KSh 35,000 | 1 | Cooked food does not keep; workers eat on weekdays. |
| 💈 **Kinyozi & Salon** | Haircuts, shaves, braids, wash & set, kids' cuts | KSh 55,000 | 1 | A barber serves ~12 a day; Fridays and Saturdays fill up; needs power. |
| 🚗 **Splash Car Wash** | Body wash, full wash, engine wash, boda wash, carpets | KSh 60,000 | 2 | Nobody washes a car in the rain; weekends are busy. |
| 👗 **Kitenge & Ankara House** | Kitenge dresses, Ankara shirts, kanga/leso, school uniforms, tailoring | KSh 80,000 | 2 | Fabric keeps, but stock ties up cash; weddings and school openings sell out. |
| 📲 **Mobile Money Agent** | Withdrawals, deposits, airtime, power tokens, bills | KSh 50,000 | 2 | Commission is fixed by the network; trust and being open matter most. |
| 🏍️ **Boda Boda Stage** | Short and long rides, parcels, market loads | KSh 90,000 | 3 | Rain and matatu strikes are good days; fuel prices bite. |
| 🍖 **Nyama Choma Joint** | Nyama choma, mutura, kachumbari & ugali, sodas | KSh 70,000 | 3 | Weekends make the money; meat bought Monday is gone by Friday. |
| 🌽 **Posho Mill** | Milling by the 10 kg, its own unga, maize bran | KSh 120,000 | 3 | No power, no mill: a generator pays for itself. |
| 🛒 **Duka Kubwa Supermarket** | Unga, sugar, cooking oil, bread, milk, soap | KSh 250,000 | 4 | Many thin margins; an empty shelf loses the customer. |
| 🔧 **Jua Kali Garage** | Punctures, oil changes, brakes, engine repair, welding | KSh 180,000 | 4 | Fundis are few and valuable; Mondays are busy. |
| ⛽ **Biashara Petrol Station** | Petrol, diesel, paraffin, motor oil, air & water | KSh 600,000 | 5 | Pump prices are capped by the regulator: sell more litres, be honest at the pump. |

Every business also has **upgrades** (shade umbrellas, a zeer-pot cooler, a gas jiko, a solar fridge, a UV
steriliser, a pressure washer, a WhatsApp catalogue, a safe and CCTV, helmets and reflectors, a chest freezer, a
dehuller, display fridges, a diagnostic scanner, an extra pump island…), **customer care training**, a **generator
or solar** where power matters, a **night askari** where thieves matter, and a **manager** who buys the stock each
morning and runs the counter, so a big town does not need micromanaging.

## How a business day works

All of it is in `src/sim/model.ts`, pure functions with no screens, used by the reducer, the pages, the tests and
the balance check.

1. **Footfall.** Each business has a base crowd for a normal day at a fair price and 2.5 stars. It moves with the
   day of the week, the weather (rain sinks the car wash and lifts the bodas), payday, public holidays, schools
   opening, a matatu strike, a big order, a rival nearby, the **reputation** (0.25 + 0.3 × stars), advertising and
   upgrades, and a little luck. The Today tab shows each factor ("Saturday ▲70%", "Rain ▼70%").
2. **Prices.** Each product has a price the town expects. Above it, customers turn away (sharply for flour or fuel,
   gently for a haircut); below it, a few more come but each sale earns less. Mobile money commissions are fixed
   and pump prices are capped by the regulator.
3. **Capacity.** Each worker serves so many customers a day (a barber ~12, a fundi ~5, a till ~55), raised by
   upgrades and lowered by poor morale or a power cut without backup. The rest of the queue leaves.
4. **Stock.** Goods are bought before the day at that day's wholesale price (it moves ±8% daily; fuel jumps when
   prices rise). A customer who wants something that is out of stock buys it elsewhere. Overnight, perishables
   go off (sukuma 40%, cooked food 90%, milk 60%; less with a cooler or fridge) and thieves may take 30% of the
   stock unless there is an askari or a safe. Services pay for their supplies as they are used.
5. **Costs.** Wages (low, fair or generous), rent and the county's daily fee, power, water, gas or charcoal,
   upgrade running costs, advertising, and any fine.
6. **Satisfaction → reputation.** Customers rate the day: service quality (upgrades, training), served right at the
   counter, the queue, empty shelves, prices above or below fair, and the team's morale. Reputation moves a fifth of
   the way to that rating each day, so it takes good days in a row to earn stars and bad days in a row to lose them.
7. **The team.** Morale follows wages and workload; an unhappy team works slower, and someone may quit.
8. **The counter.** The player can serve up to six customers a business a day by hand. Each one asks for something
   in the town's mix of Swahili, Sheng and English; served right first time lifts satisfaction, and some tip.
   Every third in a row served right first time leaves a sure tip, twice the usual one.
9. **Good neighbours.** Each open business sends a few customers to two others (a matatu crowd at the petrol station
   shops at the supermarket): 5% more of a crowd for each open neighbour (`NEIGHBOURS` in `src/sim/model.ts`). The
   plot for sale says who helps whom, and the Today page lists it with the other reasons.

The day's report ends with the **nearest star** across the street, measured from the real numbers (reputation out of
4, profit towards the opening cost, days towards a week). It never fills up until the star is earned.

**Shangazi Neema's advice** (`src/sim/advice.ts`) turns every number that cost money into a plain sentence with the
tab that fixes it: "Yesterday you ran out of tomatoes", "14 customers gave up on the queue: hire another worker or
buy the second barber chair", "KSh 620 of stock was lost overnight: buy closer to what sells, or get the
evaporative cooler", "Customers grumble that chapati is 30% dearer than the town expects". Urgent ones (empty
shelves, no workers, the inspector coming) put a red **!** over the building and on its chip.

![A business's Today tab: the crowd, the factors and the advice](docs/business-today.webp)

## Making a business a success: the five stars

| Star | Goal |
| --- | --- |
| ★ Open for business | Serve the first customers |
| ★ A profitable day | Close a day with a profit |
| ★ A profitable week | A profit over 7 days in a row |
| ★ Loved by the town | A 4-star reputation (needs good service, upgrades and serving at the counter, not just low prices) |
| ★ Paid back | Earn back what it cost to open |

Three stars make a business *thriving*; five make it a *success*. Every 3 stars raise the **town level**, which
opens the bigger plots. Town goals add the long game: a second business, debt free, five on the street, KSh 100,000,
a KSh 20,000 day, three 4-star businesses, every business thriving, all twelve open, a million shillings, and
**Biashara tycoon**: every business a five-star success.

**Share my day** on the report turns the closed day into a square picture (the town, the day's profit, customers
served, cash and the three best businesses, "Can you run a better town?") and opens the phone's share sheet with a
line of text and the game's link, so a player can send it on WhatsApp or post it. The player picks where it goes;
where a browser can't share files, the picture downloads instead ([`src/share/shareCard.ts`](src/share/shareCard.ts)).

![The day's report](docs/report.webp)

## The town: news, weather, the SACCO

- **Calendar.** Day 1 is Monday 6 January (schools opening). Weekdays, paydays (the last days of the month and the
  first two), public holidays (Madaraka, Mashujaa, Jamhuri, Christmas…), the long and short rains.
- **Biashara Daily**, the morning paper, opens each day before anything is decided: the weather and the news, and a
  line for each business ("Nyama choma: busy (+45%)", "Car wash: quiet (−70%)").
- **Events** (worked out from the game's seed and the day, so a reload never changes them): power cuts, fuel price
  rises for four days, matatu strikes, big orders (a harambee, a wedding, the football club's cup), the county
  inspector (well-run businesses pass and gain trust, the rest are fined), thieves, and a rival opening nearby.
- **The climate season** (`spellOf` in [`src/sim/calendar.ts`](src/sim/calendar.ts)). In the dry months (January,
  February, June to September) the rains can fail for one to two weeks; in the rainy months a storm can flood the
  roads for two or three days, with a warning in the paper the day before. A **dry spell** makes vegetables and maize
  about 35% dearer at the market, rations water (the kibanda, kinyozi, nyama choma and car wash buy it by the
  jerrycan; the car wash can wash fewer cars) and sends a few more people to the duka for cold drinks. A **flood**
  keeps most of the town at home (the bodas get through and stalled cars need the garage) and spoils a quarter of the
  produce left overnight in a stall without drainage. Shangazi Neema says what each one costs and what fixes it.
- **Climate upgrades** that pay back: a *drip-irrigated farm co-op* (Mama Mboga, the posho mill) keeps produce at the
  usual price in a dry spell; a *rainwater tank* (kibanda, kinyozi, nyama choma) and the car wash's own tank end the
  rationing; a *raised floor & drainage* (Mama Mboga, kibanda, fashion, posho mill, supermarket) keeps the stock dry
  in a flood. Solar counts too. **Climate ready**, a town goal, asks for three businesses ready for either.
- **Pan-African towns** ([`src/sim/region.ts`](src/sim/region.ts)). Settings → *Where the town is* moves the town to
  Kenya, Tanzania, Uganda, Nigeria, Ghana or South Africa; the first guess comes from the phone's time zone. The move
  changes the money on screen (KSh, TSh, USh, ₦, GH₵, R, converted from shillings at a rounded game rate), the public
  holidays the town keeps (Saba Saba, Martyrs' Day, Democracy Day, Founders' Day, Heritage Day…) and the local names:
  the nyama choma joint is a Suya Spot in Nigeria, a Chichinga Spot in Ghana and a Shisanyama in South Africa; the
  bodas are okadas; the M-money agent is a POS agent or a MoMo agent; sukuma is ugu, kontomire or morogo. The
  simulation itself still counts Kenyan shillings, so a business earns the same wherever the town is.
- **The SACCO** lends to grow: up to KSh 50,000 plus 40% of what the open businesses cost, repaid with 10% over 20
  days at the close of each day. Repaying early costs nothing extra. Cash below zero is an overdraft at 2% a day.
- **The wallet** keeps every payment in and out, and the books of every business side by side.

![Biashara Daily, the morning paper](docs/news.webp)

## Screens

| Address | Screen |
| --- | --- |
| `#/welcome`, `#/story` | Name and look; Shangazi Neema's story |
| `#/town` | The 3D street: drag to pan, wheel or pinch to zoom, tap a building or a label to open it. HUD: the owner and town level, the date and weather, cash, Goals · SACCO · News, the business chips, **Close the day** |
| `#/business/<id>/today` · `stock` · `prices` · `team` · `upgrades` · `books` | A business's page (`src/screens/BizPage.tsx`) |
| `#/business/<id>/open` | A plot for sale, or locked by the town level |
| `#/business/<id>/counter` | Serving at the counter (`src/serve/Counter.tsx`) |
| `#/news`, `#/report` | The morning paper; the last day's report |
| `#/wallet/cash` · `loan` · `books` | Cash and payments; the SACCO; every business's books |
| `#/goals/businesses` · `town` | Stars and goals |
| `#/menu`, `#/settings`, `#/help` | Main menu, settings (name and look, lighting, sound, music, reduce motion, country, start again), how to play |

Back and Forward in the browser work, and a typed address opens that screen if the player may go there yet.

![Serving at the counter](docs/counter.webp)
![The books: profit day by day](docs/business-books.webp)

## Design

- **Stage.** 874 × 402 (an iPhone held sideways), scaled to fit the window and re-fitted on rotation, with a
  "turn your phone sideways" hint in portrait, as in TemoLima (`src/fit.ts`, `src/App.tsx`).
- **Colours.** Blue and yellow lead: navy `#0a2557` and blue `#1552b8` for frames, headings and pills; yellow
  `#ffc61a` for buttons, highlights and the frame's inner edge; white-blue `#eef4ff` sheets for reading. Green and red
  only for profit and loss. All tokens are at the top of `src/styles.css`.
- **The look.** TemoLima's: cream sheets become white-blue sheets in a yellow-and-navy frame; gold buttons become
  yellow buttons with dark text; dark nav pills with a yellow ring; figure tiles with an uppercase label; Poppins
  and the Twemoji icon font (bundled, so icons look the same on every phone).
- **The town.** three.js with cel shading in three tones and an ink outline (TemoLima's toon style), built from
  simple shapes in `src/town/models.ts`: painted shop signs on canvases, iron-sheet roofs, striped awnings,
  yellow-and-black kerbs, wooden power poles with sagging wires, acacias and jacarandas, a clock-tower roundabout,
  matatus in bold livery, bodas with riders, and people in headwraps, caps and kitenge colours. Plots for sale are
  fenced in blue iron sheets with a yellow sign. Rainy days darken the sky and it rains.
- **People.** Portraits are drawn in SVG (`src/components/Avatar.tsx`): doeks, braids, afros, fades, a kufi.
- **Sound.** Made in the browser with Web Audio (`src/sfx.ts`): a ding, a cash-register ka-ching, a fanfare, and a
  soft pentatonic marimba loop; each can be turned off in Settings.

## Game controllers

Xbox, PlayStation, Nintendo Switch, 8BitDo and other USB pads, and clip-on phone controllers play the whole game: connect one
and press any button. The stick or D-pad moves between buttons, A / ✕ chooses, B / ○ goes back, the right stick looks around the
town, the triggers zoom, the bumpers change a page's section and Start opens the menu. Select (or F2) lists the controls and sets
up unusual controllers. The arrow keys and Enter work the same way, so no mouse is needed. `public/pad.js` reads the controllers and
`public/pads.js` is this game's mapping; `tests/controller.spec.ts` plays it with pretend controllers.

## Lighting looks

*Settings → Lighting* picks how the 3D town is lit. The same four looks, with the same names and order, are in every
Kunta Content web game:

| Look | What it does in Biashara Town |
|---|---|
| **Flat** | One even light, no shading, no shadows, no fog: every colour exactly as painted. The clearest and the quickest to draw. |
| **Key light** (default) | The sun from one side with cast shadows and a light from the sky: the town as it has always looked. |
| **Fill + rim** | More light from the sky, a soft fill from the other side, gentler and cheaper shadows, and a warm rim of light round the edges of buildings, people and cars. |
| **Glow + fog** | Shop signs, lit windows, the nyama grill and the jiko, the clock face and the street lamps glow (with soft halos), the stars and the cash on the HUD glow, and a warm haze tints the far end of the street. |

The choice is kept in `localStorage` under `biz-lighting` (an unknown value opens in Key light) and goes through the
game's `lighting` action like every other setting. The looks are a table in
[`src/lighting/looks.ts`](src/lighting/looks.ts) (`ambient`, `key`, `fill`, `rim`, `glow`, `fog`);
[`src/lighting/apply.ts`](src/lighting/apply.ts) turns one into the town's lights. Switching looks changes lights,
shared shader uniforms and a few flags, nothing per frame; a shadow map that is no longer needed is disposed. The rim
is a term in the toon shader, and the glow uses emissive materials and one shared halo sprite instead of a bloom pass,
so it stays cheap on low-cost phones. On a phone with 2 GB of memory or less (or two cores), the halos are left out
and the shadow maps are half the size. The labels and the HUD are drawn over the town, so no look hides them.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run preview    # serve the production build
npm run typecheck  # TypeScript, no output files
npm run sim        # the balance check: every business played 60 days three ways
npm test           # Playwright play-tests and simulation checks
```

Needs Node 18 or newer (CI uses Node 20). There is no backend: everything runs in the browser and the game is saved
on the phone (`localStorage`).

**Stack**: React 19 and TypeScript 5, Vite 6, three.js 0.170 for the town, Playwright for the tests. The only other runtime
dependency is mixpanel-browser, for the playtest analytics (off unless a token is set).

## Deploy

As TemoLima: every push to `main` builds the site and publishes it to GitHub Pages with
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) (install → type-check → `vite build` → deploy). In the
repository settings, set *Pages → Build and deployment → Source* to **GitHub Actions** once. The build uses a relative
base, so it works at `https://<user>.github.io/business-game/` or any other path. Pull requests run
[`.github/workflows/tests.yml`](.github/workflows/tests.yml): type-check, build and the Playwright tests.

## Play offline and install to the home screen

[`public/sw.js`](public/sw.js) is a service worker. On the first visit it keeps the whole game on the phone (the
page, every script, the 3D town, fonts and icons), two files at a time so the game stays quick to open. From the
second visit on, the game opens and plays with no signal. The page itself is fetched fresh when there is a signal
(falling back to the kept copy after 3 seconds), and the hashed files are served from the phone. The list of files
is written into `sw.js` at build time by a small Vite plugin in [`vite.config.ts`](vite.config.ts), so each deploy
is a new version; the version before is kept until the new one is complete. Saves stay in `localStorage` as before.

*Settings → On your phone* says whether the game is ready to play offline (with a button to download the rest if a
visit was cut short) and offers **Add to home screen**: the browser's own install prompt on Android and Chrome, and
the Share → Add to Home Screen steps on iPhone. The manifest opens the game full screen in landscape.

Add `?fresh` to the address to skip the service worker (handy after a deploy); `?dev` skips it too.

## Analytics

The playtest build reports how players play to Mixpanel, ported from TemoLima's analytics. Every event and property is
listed in [`docs/analytics.md`](docs/analytics.md). The questions they answer:

- **Where do new players stop?** `first_day_step` for each step of the guided first day, in order, then
  `first_day_completed`. A funnel on `step_number` shows the step each player never reached.
- **How long do they play, and do they come back?** `session_started` (with `returning` and
  `days_since_first_visit`), `session_ended` (with `session_seconds` and `last_screen`) and `day_closed`.
- **What do they do?** `screen_viewed` for every screen, and an event for each decision: opening a business, buying
  stock, serving at the counter, prices, team, ads, upgrades, SACCO loans, stars and town levels.

It is **off until a token is set**: nothing is loaded or sent without one. To turn it on, make a Mixpanel project for
the game (a separate one from TemoLima's) and add its project token as a repository *variable* named
`MIXPANEL_TOKEN` (*Settings → Secrets and variables → Actions → Variables*); the deploy workflow passes it to the build.
After a few screens the player is asked once whether to help improve the game; **No thanks** stops every event on
that phone. No names or other personal details are sent: the owner's name stays on the phone.

## Crash reports (Sentry)

The published game sends its errors to Sentry ([`src/monitoring/`](src/monitoring), the same set-up as TemoLima's), so
a broken screen on a player's phone reaches the team with the game version, the screen and whether the phone was
online. It stays off until the repository has these settings (*Settings → Secrets and variables → Actions*):

- variable `SENTRY_DSN`: the Sentry project's DSN (*Project settings → Client Keys*);
- variables `SENTRY_ORG` and `SENTRY_PROJECT`: the organization and project slugs;
- secret `SENTRY_AUTH_TOKEN`: an organization token, so the deploy can send source maps (they are deleted before
  publishing, so players never download them).

Reports carry no player: no name, save file, cookies, query string or console messages. In the Sentry project's
*Security & Privacy* settings, turn on **Data Scrubber** and **Prevent Storing of IP Addresses**. Reports made offline
wait on the phone (up to 30) and go when the signal returns; at most 25 go per visit. The SDK downloads on its own
after the first screen, so it never slows the start. It is off in development and the play-tests;
`localStorage['biz-sentry-test'] = '1'` turns on a test sink that keeps reports in `window.__bizSentry` and sends
nothing ([`tests/sentry.spec.ts`](tests/sentry.spec.ts)).

## Project structure

```
src/
  main.tsx                 entry point (fonts, styles)
  App.tsx                  scales the stage; page addresses; sound; routes the intro, the town and every screen
  state.ts                 game state, every player action (reducer), closing the day, the SACCO, town goals,
                           page addresses (pathOf / routeTo) and saving
  money.ts                 KSh on screen
  sfx.ts                   sound effects and the music loop (Web Audio)
  fit.ts                   the 874 × 402 stage and its fit to the window
  sim/
    catalog.ts             the twelve businesses: products, prices, costs, crowds, weeks, upgrades, looks
    calendar.ts            the calendar, weather and the town's news, from the seed and the day
    model.ts               one business day: demand, capacity, stock, spoilage, costs, satisfaction,
                           reputation, morale, goals and the town level
    advice.ts              Shangazi Neema's advice for a business, with the tab that fixes each problem
    index.ts               all of the above, for scripts/sim-check.mjs
  town/
    Town.tsx               the town screen: the 3D street, labels over the plots, the HUD, the coach
    engine.ts              three.js scene: roads, roundabout, plots, traffic, rain, camera, tap to open
    models.ts              buildings for every business, plots for sale, people, bodas, matatus, cars, trees
    art.ts                 toon materials, ink outlines, painted signs, kitenge prints, awnings, rim and halos
  lighting/
    looks.ts               the four lighting looks, the saved choice (localStorage biz-lighting)
    apply.ts               a look turned into the town's lights, shadows, rim, glow and haze
  screens/
    BizPage.tsx            a business: Today, Stock, Prices & ads, Team, Upgrades, Books
    Dialogs.tsx            a plot for sale, the day's report, the morning paper
    Pages.tsx              wallet and SACCO, goals, main menu, settings, how to play
  serve/Counter.tsx        serving customers at the counter
  first/Intro.tsx          naming the owner and Shangazi Neema's story
  components/              Page and Dialog shells, navigation, tiles, stars, meters, avatars
  analytics/               Mixpanel: the events (useAnalytics.ts), the SDK and consent (mixpanel.ts), visit
                           details (context.ts), the consent card (Consent.tsx)
  net/                     the service worker's status and the download button (offline.ts); home screen
                           install (install.ts)
  dev/hook.ts              ?dev in a dev build: window.__biz for the tests
  fonts/                   Poppins (OFL) and Twemoji (CC-BY 4.0 / OFL), bundled
public/                    manifest, icons and the service worker (sw.js)
scripts/sim-check.mjs      the balance check
tests/                     Playwright: the first day, the SACCO and a second business, and the simulation's rules
docs/                      screenshots for this README; analytics.md, every analytics event
```

## Tests and the balance check

`npm test` runs:

- **`tests/first-day.spec.ts`** in Chromium (WebGL through SwiftShader): the whole first session as a player plays
  it (name, story, the town, buy stock, serve a customer at the counter right first time, close the day, the report,
  the morning paper, Neema's next hint), and borrowing from the SACCO to open the kibanda.
- **`tests/offline.spec.ts`** in Chromium, on the production build (`npm run build` first; skipped without it): a
  second visit opens and plays the first day with the network cut off, Settings says the game is ready to play
  offline, and the manifest makes it installable.
- **`tests/analytics.spec.ts`** in Chromium, with the events kept on the page instead of sent: the first visit and
  its UTM tags, the first-day steps and screens, `day_closed`, and the consent card (asked after a few screens; No
  thanks stops every event).
- **`tests/analytics-rules.spec.ts`**, no browser: the events each change of state sends, in order, and that a
  refused action (not enough cash) sends nothing.
- **`tests/climate.spec.ts`**: dry spells and floods come from the seed and stay the same whichever day asks; the paper
  names them and warns of a flood the day before; produce is dearer in a dry spell unless the stall buys from the
  co-op; the car wash is rationed without its tank; floodwater spoils stock without drainage; the climate upgrades
  pay back over a season; and, in Chromium, the paper and the stall's upgrades in a dry spell.
- **`tests/region.spec.ts`**: Kenya stays exactly as it was; the money follows the country (with cents for cedis and
  rand); each country keeps its own holidays; the local names, and a move back restores the Kenyan ones; and, in
  Chromium, moving the town to Nigeria in Settings shows naira and the Suya Spot, and stays after a reload.
- **`tests/lighting.spec.ts`**: the four lighting looks keep their ids, labels and order; the choice is saved under
  `biz-lighting` and read back, and anything else falls back to Key light; each look sets the town's lights (Key
  light exactly as before, rain included); and, in Chromium, each look picked in Settings draws without an error and
  stays after a reload.
- **`tests/share.spec.ts`**: Share my day sends a 1080 × 1080 picture, the day in words and the game's link (with no
  screen or query in it); where files can't be shared, the picture downloads.
- **`tests/sim.spec.ts`**, no browser: every business makes money over two weeks when stocked and fairly priced; empty
  shelves sell nothing and the advice says so; prices far above fair cost stars; the goals are earned; the same day
  always computes the same.

`npm run sim` plays every business for 60 days three ways (well run, run plainly, run carelessly with high prices
and overbuying) and prints what each earns a day, its reputation and how many days it takes to pay back. Well run,
each pays back in about 7 to 24 days; tune the numbers in `src/sim/catalog.ts`.

If Playwright's own browser is not installed, `BIZ_CHROMIUM=/path/to/chromium npm test` uses another.

## Assumptions and open decisions

- **Prices and costs** are small-town Kenyan estimates, rounded, not sourced figures; the game is about decisions,
  not exact prices. Money is shown in KSh only (TemoLima converts to the player's currency; that could follow).
- **Names and words** lean Kenyan and Tanzanian (Swahili, Sheng) with pan-African touches (Ankara, kitenge, jua
  kali, boda boda). More regional businesses (a spaza shop, a chop bar, a suya spot, a shisanyama) would fit the same
  catalogue format.
- **One owner, one town.** No other players or rival owners; rivals appear as news events.
- **Not yet built** (TemoLima has them; they are good next steps): cloud save, game-controller support, read-aloud, partner offers, certificates.
- **The repository** was empty; this is the first version. TemoLima was used as the reference for structure, art
  direction and logic, and was not changed.
