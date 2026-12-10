/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Mixpanel (src/analytics): the project's token; analytics are off without it. 'off' in VITE_MIXPANEL also turns them off */
  readonly VITE_MIXPANEL_TOKEN?: string;
  readonly VITE_MIXPANEL?: string;
}
