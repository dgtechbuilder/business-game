import { useSyncExternalStore } from 'react';
import { Btn } from '../components/ui';
import { askConsent, onConsentChange, setConsent } from './mixpanel';

/* The analytics consent card: asked once, after the player has seen a few screens of the game (CONSENT_AFTER in
   ./mixpanel.ts). It sits at the foot of the stage and does not stop play; the answer is kept on the phone. */
export function AnalyticsConsent() {
  const ask = useSyncExternalStore(onConsentChange, askConsent, () => false);
  if (!ask) return null;
  return (
    <div className="mp-consent" role="dialog" aria-label="Help improve Business Game">
      <div className="mp-consent-text">
        <b>Help improve Business Game?</b>
        <span>We count how the game is played (screens, taps, days, time) to make it better. No names or messages are sent.</span>
      </div>
      <button type="button" className="mp-consent-no" onClick={() => setConsent('denied')}>
        No thanks
      </button>
      <Btn size="small" onClick={() => setConsent('granted')}>
        Allow
      </Btn>
    </div>
  );
}
