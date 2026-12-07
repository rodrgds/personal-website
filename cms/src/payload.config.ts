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

import {
  Code,
  Details,
  FontSample,
  Gallery,
  Kbd,
  Logo,
  MathBlock,
  size,
} from "./blocks";
import { CvEntries } from "./collections/CvEntries";
import { CvSkills } from "./collections/CvSkills";
import { Faves } from "./collections/Faves";
import { Media } from "./collections/Media";
import { Pages } from "./collections/Pages";
import { Posts } from "./collections/Posts";
import { Socials } from "./collections/Socials";
import { Uses } from "./collections/Uses";
import { Homepage } from "./globals/Homepage";

const dirname = path.dirname(fileURLToPath(import.meta.url));

/** Local only: the first start creates this user and the admin logs in as it. */
const DEV_USER = { email: "dev@example.com", password: "dev" };
const isDev = process.env.NODE_ENV !== "production";

export default buildConfig({
  admin: {
    user: "users",
    importMap: { baseDir: dirname },
    meta: { titleSuffix: " · rgo.pt CMS" },
    autoLogin: isDev ? DEV_USER : false,
    components: {
      graphics: { Logo: "/components/Logo", Icon: "/components/Icon" },
    },
    // The dashboard leads with shortcuts and what changed; the collection
    // cards (Payload's default) stay below for everything else.
    dashboard: {
      widgets: [
        {
          slug: "quick",
          label: "Write",
          Component: "/components/dashboard/QuickActions",
          minWidth: "small",
        },
        {
          slug: "status",
          label: "At a glance",
          Component: "/components/dashboard/Status",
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
        { widgetSlug: "status", width: "medium" },
        { widgetSlug: "recent", width: "full" },
        { widgetSlug: "collections", width: "full" },
      ],
    },
  },
  collections: [
    Posts,
    Pages,
    CvEntries,
    CvSkills,
    Uses,
    Faves,
    Socials,
    Media,
    {
      slug: "users",
      auth: true,
      admin: {
        group: "Settings",
        useAsTitle: "email",
        defaultColumns: ["email", "updatedAt"],
      },
      fields: [],
    },
  ],
  globals: [Homepage],
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [
      // Links can point at a post, page or CV entry, and follow it when its
      // slug changes.
      ...defaultFeatures.filter((feature) => feature.key !== "link"),
      LinkFeature({ enabledCollections: ["posts", "pages", "cv-entries"] }),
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
        blocks: [Code, Gallery, Details, FontSample, MathBlock],
        inlineBlocks: [Logo, Kbd],
      }),
    ],
  }),
  // Folders sort Media only; the Media list has its own folder view, so the
  // nav needs no separate "Browse by Folder" link.
  folders: { browseByFolder: false },
  secret: process.env.PAYLOAD_SECRET ?? "",
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
  db: sqliteAdapter({
    client: { url: process.env.DATABASE_URL ?? "file:./cms.db" },
  }),
  sharp,
  async onInit(payload) {
    if (!isDev) return;
    const { totalDocs } = await payload.count({ collection: "users" });
    if (totalDocs === 0) {
      await payload.create({ collection: "users", data: DEV_USER });
    }
  },
});
