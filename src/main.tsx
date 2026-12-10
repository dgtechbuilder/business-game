import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './fonts/poppins.css';
import './fonts/twemoji.css';
import './styles.css';
import { initMixpanel } from './analytics/mixpanel';
import { trackInstalled } from './analytics/useAnalytics';
import { listenForInstall } from './net/install';
import { registerServiceWorker } from './net/offline';
import { reactErrorHooks, startSentry } from './monitoring/sentry';

// crash reports (src/monitoring/sentry.ts) start first, so an error on the first screen is still caught
startSentry();
// analytics start on boot (src/analytics/mixpanel.ts): the SDK is fetched alongside the first screen, and only when
// the build has a Mixpanel token
initMixpanel();
// the browser's offer to add the game to the home screen is held for Settings (src/net/install.ts)
listenForInstall(trackInstalled);
// the service worker keeps the whole game on the phone for playing offline (public/sw.js)
registerServiceWorker();

// the icon font starts loading at once, so the first emoji on screen is already the pack's
document.fonts?.load('16px "Biashara Icons"', '🥬').catch(() => {});

createRoot(document.getElementById('root')!, reactErrorHooks).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
