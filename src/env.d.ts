/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

/** This build's id (astro.config.mjs). */
declare const __BUILD__: string;

declare global {
  interface Window {
    /** Set by the KaTeX auto-render CDN bundle on posts that enable math. */
    renderMathInElement?: (
      element: HTMLElement,
      options?: {
        delimiters: Array<{
          left: string;
          right: string;
          display: boolean;
        }>;
      },
    ) => void;
  }
}

interface ImportMetaEnv {
  readonly PAYLOAD_URL?: string;
  readonly PAYLOAD_API_KEY?: string;
  readonly SITE_REFRESH_SECRET?: string;
  readonly PERSONAL_DATA_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
