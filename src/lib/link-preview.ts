// Read a web page's title, description and picture (Open Graph, then
// Twitter cards, then <title>) for the link previews (src/lib/peek.ts).
// Only public http(s) hosts are fetched, checked again on every redirect.
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const MAX_HTML_BYTES = 1_500_000;
const FETCH_TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 3;

export interface LinkPreview {
  domain: string;
  title?: string;
  description?: string;
  image?: string;
}

function isPrivateIPv4(address: string): boolean {
  const [a, b] = address.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
}

function isPrivateAddress(address: string): boolean {
  if (isIP(address) === 4) return isPrivateIPv4(address);
  const lower = address.toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
  if (mapped) return isPrivateIPv4(mapped[1]);
  return (
    lower === "::" ||
    lower === "::1" ||
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower.startsWith("fe80")
  );
}

/** The URL if it is http(s) on a public host, without credentials. */
export async function publicUrl(value: string): Promise<URL | null> {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local")) return null;
  try {
    const addresses = isIP(host)
      ? [{ address: host }]
      : await lookup(host, { all: true });
    if (addresses.length === 0) return null;
    if (addresses.some(({ address }) => isPrivateAddress(address))) return null;
  } catch {
    return null;
  }
  return url;
}

async function fetchHtml(start: URL): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    let url: URL | null = start;
    for (let hop = 0; url && hop <= MAX_REDIRECTS; hop++) {
      const response: Response = await fetch(url, {
        signal: controller.signal,
        redirect: "manual",
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; link-preview/1.0)",
          accept: "text/html,application/xhtml+xml",
          "accept-language": "en",
        },
      });
      const location = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && location) {
        url = await publicUrl(new URL(location, url).toString());
        continue;
      }
      if (!response.ok || !response.body) return null;
      const type = response.headers.get("content-type") ?? "";
      if (type && !type.includes("text/html")) return null;
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (size < MAX_HTML_BYTES) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.byteLength;
      }
      await reader.cancel().catch(() => {});
      return Buffer.concat(chunks).toString("utf8");
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(
      /&(amp|lt|gt|quot|apos|nbsp|#39);/g,
      (_, name: string) =>
        ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " })[
          name
        ] ?? " ",
    );
}

function parseMeta(html: string): Map<string, string> {
  const meta = new Map<string, string>();
  for (const tag of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = new Map<string, string>();
    for (const [, name, double, single] of tag[0].matchAll(
      /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
    )) {
      attrs.set(name.toLowerCase(), decodeEntities(double ?? single ?? ""));
    }
    const key = (attrs.get("property") ?? attrs.get("name"))?.toLowerCase();
    const content = attrs.get("content")?.trim();
    if (key && content && !meta.has(key)) meta.set(key, content);
  }
  return meta;
}

function plain(value: string | undefined): string | undefined {
  const text = value
    ?.replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text || undefined;
}

export async function linkPreview(url: URL): Promise<LinkPreview> {
  const domain = url.hostname.replace(/^www\./, "");
  const html = await fetchHtml(url);
  if (!html) return { domain };
  const meta = parseMeta(html);
  const first = (...keys: string[]): string | undefined =>
    keys.map((key) => meta.get(key)).find(Boolean);
  const title = plain(
    first("og:title", "twitter:title") ??
      decodeEntities(
        /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "",
      ),
  );
  const description = plain(
    first("og:description", "twitter:description", "description"),
  );
  let image: string | undefined;
  const rawImage = first(
    "og:image:secure_url",
    "og:image",
    "twitter:image",
    "twitter:image:src",
  );
  if (rawImage) {
    try {
      const imageUrl = new URL(rawImage, url);
      const imageHost = imageUrl.hostname.replace(/^\[|\]$/g, "");
      // A picture on a private host would have the visitor's browser reach
      // into their own network (and ask them first), so it is dropped.
      const privateHost =
        imageHost === "localhost" ||
        imageHost.endsWith(".local") ||
        (isIP(imageHost) !== 0 && isPrivateAddress(imageHost));
      if (
        !privateHost &&
        (imageUrl.protocol === "https:" || imageUrl.protocol === "http:")
      ) {
        image = imageUrl.toString();
      }
    } catch {
      // An unusable image URL: no picture.
    }
  }
  return {
    domain,
    title: title?.slice(0, 200),
    description:
      description && description.length > 240
        ? `${description.slice(0, 237)}...`
        : description,
    image,
  };
}
