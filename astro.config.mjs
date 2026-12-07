import { defineConfig, envField } from "astro/config";
import mdx from "@astrojs/mdx";
import node from "@astrojs/node";
import sitemap from "@astrojs/sitemap";
import svelte from "@astrojs/svelte";
import vercel from "@astrojs/vercel";
import { unified } from "@astrojs/markdown-remark";
import rehypePrettyCode from "rehype-pretty-code";
import { transformerCopyButton } from "@rehype-pretty/transformers";
import { whiteLogosIntegration } from "./src/integrations/white-logos";

function raiseWatcherListenerLimit() {
  return {
    name: "raise-watcher-listener-limit",
    configureServer(server) {
      const current = server.watcher.getMaxListeners();

      if (current !== 0 && current < 25) {
        server.watcher.setMaxListeners(25);
      }
    },
  };
}

const isNodeBuild = process.env.VERCEL !== "1" && !process.argv.includes("dev");

export default defineConfig({
  site: "https://rgo.pt",
  output: "server",
  redirects: {
    "/projects": "/cv",
    // /now moved onto the home page.
    "/now": "/#now",
    // There is one CV, at /cv.pdf; the old profile URLs get it.
    "/cv/compact.pdf": "/cv.pdf",
    "/cv/default.pdf": "/cv.pdf",
    "/cv/default.typ": "/cv.typ",
    // About is the home's "Read more" now.
    "/about": "/#about",
    // The SQL explorer became a page of fixed charts.
    "/db": "/stats",
    // lcom-ng is told inside the LCOM Arcade entry now.
    "/cv/lcom-ng": "/cv/arcade",
  },
  compressHTML: false,
  // Each page's CSS (a few KB) goes in its HTML: no request before the
  // first paint.
  build: { inlineStylesheets: "always" },
  // The node build serves images through a cached wrapper of Astro's default
  // endpoint (src/pages/_image-cache.ts); dev keeps Astro's own.
  image: isNodeBuild
    ? {
        endpoint: {
          route: "/_image",
          entrypoint: "./src/pages/_image-cache.ts",
        },
      }
    : {},
  env: {
    schema: {
      // The Payload server (cms/) and the key of its `site` user.
      PAYLOAD_URL: envField.string({
        context: "server",
        access: "public",
        optional: true,
      }),
      PAYLOAD_API_KEY: envField.string({
        context: "server",
        access: "secret",
        optional: true,
      }),
      // The bearer token Payload's hooks send to /api/refresh.
      SITE_REFRESH_SECRET: envField.string({
        context: "server",
        access: "secret",
        optional: true,
      }),
      // The WeTrakr app key; my profile and watch lists are public with it.
      WETRAKR_CLIENT_ID: envField.string({
        context: "server",
        access: "secret",
        optional: true,
      }),
    },
  },
  adapter: process.env.VERCEL === "1" ? vercel() : node({ mode: "standalone" }),
  integrations: [mdx(), sitemap(), svelte(), whiteLogosIntegration()],
  markdown: {
    syntaxHighlight: false,
    processor: unified({
      rehypePlugins: [
        [
          rehypePrettyCode,
          {
            theme: "github-dark",
            defaultColor: false,
            transformers: [
              transformerCopyButton({
                visibility: "hover",
                feedbackDuration: 3_000,
              }),
            ],
          },
        ],
      ],
    }),
  },
  vite: {
    // Changes with every build: the command menu asks for its index under
    // it, so a browser's cached copy never outlives a deploy.
    define: { __BUILD__: JSON.stringify(Date.now().toString(36)) },
    plugins: [raiseWatcherListenerLimit()],
    server: {
      watch: {
        // .devenv links into the Nix store (170k+ files). Following it made
        // the dev watcher crawl the whole closure and run out of heap.
        // Build output and tool caches never need watching either.
        ignored: [
          "**/.devenv/**",
          "**/.direnv/**",
          "**/dist/**",
          "**/.jampack/**",
          "**/.vercel/**",
        ],
      },
    },
    // Pre-bundle client deps that are only reached through dynamic imports or
    // late islands. Discovering them mid-session makes Vite re-optimise and can
    // load two copies of Svelte, which breaks runes reactivity in dev.
    optimizeDeps: {
      include: ["svelte/reactivity"],
    },
  },
});
