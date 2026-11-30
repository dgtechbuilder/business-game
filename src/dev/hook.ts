/* Play-tests only (?dev in a dev build): the game's state and dispatch on window.__biz, so tests can read the
   state and jump ahead. Never part of the published game. */
import { BIZ } from '../sim/catalog';
import { newBiz } from '../sim/model';
import type { Action, GameState } from '../state';

declare global {
  interface Window {
    __biz?: { state: () => GameState; dispatch: (a: Action) => void; openAll: () => void; skipIntro: () => void };
  }
}

export function install(get: () => GameState, dispatch: (a: Action) => void) {
  window.__biz = {
    state: get,
    dispatch,
    /** every business open, with plenty of cash: for screenshots of the whole street */
    openAll: () => {
      const s = get();
      dispatch({ type: 'devSet', patch: { cash: 2_000_000, guided: true, newsDay: s.day, biz: Object.fromEntries(BIZ.map(d => [d.id, s.biz[d.id].open ? s.biz[d.id] : newBiz(d, true, s.day)])) as GameState['biz'] } });
    },
    /** straight past the name and the story */
    skipIntro: () => {
      dispatch({ type: 'create', name: 'Wanjiku', look: 0 });
      dispatch({ type: 'storyDone' });
    },
  };
}
