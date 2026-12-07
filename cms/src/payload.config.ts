import path from "node:path";
import { fileURLToPath } from "node:url";

import { sqliteAdapter } from "@payloadcms/db-sqlite";
import {
  BlocksFeature,
  EXPERIMENTAL_TableFeature,
  FixedToolbarFeature,
  LinkFeature,
  lexicalEditor,
  UploadFeature,
} from "@payloadcms/richtext-lexical";
import { buildConfig } from "payload";
import sharp from "sharp";

import { Code, Details, Gallery, Kbd, Logo, MathBlock, size } from "./blocks";
import { CvEntries } from "./collections/CvEntries";
import { CvSkills } from "./collections/CvSkills";
import { Faves } from "./collections/Faves";
import { Media } from "./collections/Media";
import { Posts } from "./collections/Posts";
import { Socials } from "./collections/Socials";
import { SYNCED } from "./collections/synced";
import { Uses } from "./collections/Uses";
import { Homepage } from "./globals/Homepage";
import { migrations } from "./migrations";
import { refreshAfterGlobalChange, withRefresh } from "./refresh";
import { SITE_ICON } from "./site";

const dirname = path.dirname(fileURLToPath(import.meta.url));

/** Local only: the first start creates this user and the admin logs in as it. */
const DEV_USER = { email: "dev@example.com", password: "dev" };
const isDev = process.env.NODE_ENV !== "production";

export default buildConfig({
  admin: {
    user: "users",
    importMap: { baseDir: dirname },
    meta: {
      titleSuffix: " · rgo.pt CMS",
      icons: [{ rel: "icon", type: "image/png", url: SITE_ICON }],
    },
    autoLogin: isDev ? DEV_USER : false,
    components: {
      graphics: { Logo: "/components/Logo", Icon: "/components/Icon" },
    },
    // The dashboard is what gets checked or written most: shortcuts, the
    // posts, counts, the sync jobs and recent edits. Payload's collection
    // cards are left off; the nav has them.
    dashboard: {
      widgets: [
        {
          slug: "quick",
          label: "Write",
          Component: "/components/dashboard/QuickActions",
          minWidth: "small",
        },
        {
          slug: "posts",
          label: "Posts",
          Component: "/components/dashboard/Posts",
          minWidth: "small",
        },
        {
          slug: "status",
          label: "At a glance",
          Component: "/components/dashboard/Status",
          minWidth: "small",
        },
        {
          slug: "syncs",
          label: "Syncs",
          Component: "/components/dashboard/Syncs",
          minWidth: "small",
        },
        {
          slug: "recent",
          label: "Recently edited",
          Component: "/components/dashboard/Recent",
          minWidth: "medium",
        },
      ],
      defaultLayout: [
        { widgetSlug: "quick", width: "medium" },
        { widgetSlug: "posts", width: "medium" },
        { widgetSlug: "status", width: "medium" },
        { widgetSlug: "syncs", width: "medium" },
        { widgetSlug: "recent", width: "full" },
      ],
    },
  },
  collections: [
    ...[Posts, CvEntries, CvSkills, Uses, Faves, Socials, Media].map(
      withRefresh,
    ),
    {
      slug: "users",
      // The site and its sync jobs sign in with an API key (the `site` user).
      auth: { useAPIKey: true },
      admin: {
        group: "Settings",
        useAsTitle: "email",
        defaultColumns: ["email", "updatedAt"],
      },
      fields: [],
    },
    ...SYNCED,
  ],
  globals: [
    {
      ...Homepage,
      hooks: { afterChange: [refreshAfterGlobalChange] },
    },
  ],
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [
      // Links can point at a post or CV entry, and follow it when its slug
      // changes.
      ...defaultFeatures.filter((feature) => feature.key !== "link"),
      LinkFeature({ enabledCollections: ["posts", "cv-entries"] }),
      FixedToolbarFeature(),
      EXPERIMENTAL_TableFeature(),
      UploadFeature({
        collections: {
          media: {
            fields: [{ name: "caption", type: "text" }, size],
          },
        },
      }),
      BlocksFeature({
        blocks: [Code, Gallery, Details, MathBlock],
        inlineBlocks: [Logo, Kbd],
      }),
    ],
  }),
  // Folders sort Media only; the Media list has its own folder view, so the
  // nav needs no separate "Browse by Folder" link.
  folders: { browseByFolder: false },
  secret: process.env.PAYLOAD_SECRET ?? "",
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
  // Locally the schema follows the config (push); production applies the
  // migrations in src/migrations when it starts (`bun run migrate:create`
  // after changing fields).
  db: sqliteAdapter({
    client: { url: process.env.DATABASE_URL ?? "file:./cms.db" },
    migrationDir: path.resolve(dirname, "migrations"),
    prodMigrations: migrations,
  }),
  sharp,
  // Users the environment names are created when missing, never changed:
  // the admin (production's first login) and the site's API user.
  async onInit(payload) {
    const ensure = async (data: {
      email: string;
      password: string;
      enableAPIKey?: boolean;
      apiKey?: string;
    }) => {
      const { totalDocs } = await payload.count({
        collection: "users",
        where: { email: { equals: data.email } },
      });
      if (totalDocs === 0) await payload.create({ collection: "users", data });
    };
    if (isDev) await ensure(DEV_USER);
    const { ADMIN_EMAIL, ADMIN_PASSWORD, SITE_API_KEY } = process.env;
    if (ADMIN_EMAIL && ADMIN_PASSWORD) {
      await ensure({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    }
    if (SITE_API_KEY) {
      await ensure({
        email: "site@rgo.pt",
        password: crypto.randomUUID(),
        enableAPIKey: true,
        apiKey: SITE_API_KEY,
      });
    }
  },
});
