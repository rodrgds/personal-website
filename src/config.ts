// Place any global data in this file.
// You can import this data from anywhere in your site by using the `import` keyword.

export const SITE_TITLE = "Rodrigo Dias";
export const SITE_DESCRIPTION =
  "I'm Rodrigo Dias, a Portuguese tech enthusiast and this is my personal website.";

// The CMS, for links into it from the browser (admin mode, live preview).
// The server reads its own address from PAYLOAD_URL.
export const CMS_PUBLIC_URL = "https://cms.rgo.pt";
export const CMS_ADMIN_URL = `${CMS_PUBLIC_URL}/admin`;

// rgo-app, where the site's notes are written, for admin mode's links into it
// with the vault source. This is its web version, reachable only on Tailscale.
export const APP_URL = "https://app.rgo.pt";
