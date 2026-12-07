import path from "node:path";
import { fileURLToPath } from "node:url";

import { sqliteAdapter } from "@payloadcms/db-sqlite";
import {
  BlocksFeature,
  CodeBlock,
  EXPERIMENTAL_TableFeature,
  FixedToolbarFeature,
  lexicalEditor,
  UploadFeature,
} from "@payloadcms/richtext-lexical";
import { buildConfig } from "payload";
import sharp from "sharp";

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
      admin: { group: "Settings", useAsTitle: "email" },
      fields: [],
    },
  ],
  globals: [Homepage],
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [
      ...defaultFeatures,
      FixedToolbarFeature(),
      EXPERIMENTAL_TableFeature(),
      UploadFeature({
        collections: {
          media: { fields: [{ name: "caption", type: "text" }] },
        },
      }),
      BlocksFeature({
        blocks: [
          CodeBlock({
            defaultLanguage: "ts",
            languages: {
              ts: "TypeScript",
              js: "JavaScript",
              sh: "Shell",
              nix: "Nix",
              sql: "SQL",
              json: "JSON",
              css: "CSS",
              html: "HTML",
              py: "Python",
              rust: "Rust",
              plaintext: "Plain text",
            },
          }),
          {
            slug: "math",
            labels: { singular: "Math", plural: "Math" },
            fields: [
              {
                name: "latex",
                type: "code",
                required: true,
                admin: { language: "latex" },
              },
            ],
          },
        ],
        inlineBlocks: [
          {
            slug: "logo",
            labels: { singular: "Logo", plural: "Logos" },
            admin: { components: { Label: "/components/LogoLabel" } },
            fields: [
              {
                name: "file",
                type: "upload",
                relationTo: "media",
                required: true,
              },
            ],
          },
        ],
      }),
    ],
  }),
  folders: {},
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
