/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Mixpanel (src/analytics): the project's token; analytics are off without it. 'off' in VITE_MIXPANEL also turns them off */
  readonly VITE_MIXPANEL_TOKEN?: string;
  readonly VITE_MIXPANEL?: string;
  /** Sentry crash reports (src/monitoring): the project's DSN; no reports when unset */
  readonly VITE_SENTRY_DSN?: string;
}
