# Analytics events

The playtest build sends these events to Mixpanel when a token is set (`MIXPANEL_TOKEN`, see the README). They are
made in [`src/analytics/useAnalytics.ts`](../src/analytics/useAnalytics.ts) by comparing the game's state before and
after each action, so an action the game refuses (not enough cash) sends nothing. Nothing is sent before the player
has seen a few screens and been asked, and nothing after **No thanks**. No names or other personal details are sent.

## On every event

| Property | What it is |
| --- | --- |
| `session_id` | one visit, from opening the game to closing it |
| `game_version` | the package version and the commit it was built from |
| `installed` | the game was opened from the home screen |
| `device_type` | `mobile`, `tablet` or `desktop` |
| `browser` | Chrome, Safari, Samsung Internet, Opera, Firefox, Edge… |
| `day`, `town_level`, `businesses_open` | where the player is in the game |
| `country` | where the town is: `KE`, `TZ`, `UG`, `NG`, `GH` or `ZA` |

## The visit

| Event | When | Properties |
| --- | --- | --- |
| `first_visit` | the first time on this phone | `referrer` (direct, search, social or the site), `utm_source`, `utm_medium`, `utm_campaign`, `locale`, `offline_capable` |
| `session_started` | every visit | `returning`, `days_since_first_visit`, `phase`, the UTM tags |
| `session_ended` | the game is closed or hidden (sent at once) | `session_seconds`, `last_screen`, `screens_viewed`, `phase` |
| `screen_viewed` | every screen | `screen` (welcome, story, town, business_today, business_stock, counter, plot_for_sale, wallet_loan, goals_town, settings, report, news…), `business_id`, `path` |
| `app_installed` | added to the home screen | `how` |
| `day_shared` | Share my day on the report | `how` (shared, downloaded, cancelled, failed), `day` |
| `offline_download` | the whole game is kept on the phone | `kept`, `total`, `ready` |

## The guided first day

| Event | When | Properties |
| --- | --- | --- |
| `first_day_step` | each step, once per phone | `step_id`, `step_number` (1 to 6), `seconds_since_start` |
| `first_day_completed` | after the last step | `seconds_since_start` |

The steps, in order: `name_owner`, `read_story`, `first_stock`, `first_customer`, `first_day_closed`,
`first_paper_read`. A Mixpanel funnel on `step_number` shows where new players stop.

## Playing

| Event | When | Properties |
| --- | --- | --- |
| `owner_created` | the owner is named (the name is not sent) | `look` |
| `story_completed` | Shangazi Neema's story is read | |
| `business_opened` | a plot is bought | `business_id`, `cost`, `town_level`, `businesses_open`, `with_loan` |
| `stock_bought` | stock is bought | `business_id`, `units`, `spent`, `suggested` |
| `customer_served` | a customer is served at the counter | `business_id`, `right_first_time`, `tip`, `served_today` |
| `price_changed` | a price is changed | `business_id`, `product_id`, `price`, `fair_price` |
| `team_changed` | workers or wages are changed | `business_id`, `setting`, `value` |
| `ads_changed` | the ads level is changed | `business_id`, `level` |
| `upgrade_bought` | an upgrade is bought | `business_id`, `upgrade_id`, `cost` |
| `day_closed` | every day played | `profit`, `cash_after`, `businesses_open`, `losing_businesses`, `customers_served`, `loan_owed`, `town_level`, `stars`, `climate` (`none`, `drought` or `flood`), `climate_ready` (businesses ready for dry spells or floods) |
| `business_star_earned` | a business earns a star | `business_id`, `goal_id`, `stars` |
| `town_level_reached` | the town reaches a new level | `town_level` |
| `town_goal_earned` | a town goal is earned | `goal_id` |
| `loan_taken` | a SACCO loan is taken | `amount`, `owed` |
| `loan_repaid` | a SACCO loan is paid off | `early` |
| `setting_changed` | a setting is changed | `setting`, `value` |
| `country_changed` | the town is moved in Settings | `from`, `to`, `day` |
| `game_restarted` | the game is started again | `day_reached`, `businesses_open`, `town_level`, `cash` |

## Testing

Set `localStorage['biz-mp-test'] = '1'` and reload: every event is kept on the page in `window.__bizMixpanel` and
nothing is sent. `tests/analytics.spec.ts` and `tests/analytics-rules.spec.ts` use this.
