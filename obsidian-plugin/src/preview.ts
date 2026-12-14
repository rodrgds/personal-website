// Live preview, the parts without Obsidian: the request's timeout and
// coalescing, the page the iframe shows and the files its missing
// pictures map to (docs/vault-content.md, "Live preview").

import { z } from "zod";

import type { MediaFile } from "../../src/lib/vault/schemas";
import type { MediaIndex } from "./media";
import { SITE_URL } from "./site";

export const PREVIEW_URL =
  "http://rgo-vps.long-barometric.ts.net:4322/_preview";
export const PREVIEW_TIMEOUT_MS = 8000;
export const PREVIEW_DEBOUNCE_MS = 300;
/** Larger files are not sent into the page. */
export const MAX_ASSET_BYTES = 15 * 1024 * 1024;

/** Rejects with `Error(message)` if `promise` takes longer than `ms`. */
export async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  message = "timed out",
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** Runs `run` one at a time. Triggers that arrive while it runs collapse
 * into one more run after it, so `run` should read the latest state when
 * it starts. */
export class Coalescer {
  private running = false;
  private again = false;

  constructor(private readonly run: () => Promise<void>) {}

  trigger(): void {
    if (this.running) {
      this.again = true;
      return;
    }
    void this.loop();
  }

  private async loop(): Promise<void> {
    this.running = true;
    try {
      do {
        this.again = false;
        try {
          await this.run();
        } catch {
          // The runner reports its own failures; the next trigger retries.
        }
      } while (this.again);
    } finally {
      this.running = false;
    }
  }
}

/** The script that runs inside the previewed page. It keeps the scroll
 * position across renders and asks the plugin for pictures the public site
 * does not have yet. */
function pageScript(scrollY: number): string {
  const y = Number.isFinite(scrollY) && scrollY > 0 ? Math.round(scrollY) : 0;
  return `(function(){
var y=${y},ready=false,timer=0,waiting={};
function restore(){if(y)scrollTo(0,y)}
addEventListener("DOMContentLoaded",restore);
addEventListener("load",function(){restore();ready=true});
addEventListener("scroll",function(){
if(!ready||timer)return;
timer=setTimeout(function(){timer=0;parent.postMessage({type:"rgo-preview-scroll",y:scrollY},"*")},100)});
addEventListener("error",function(e){
var t=e.target,n=t&&t.tagName;
if(n!=="IMG"&&n!=="SOURCE"&&n!=="VIDEO")return;
var s=t.currentSrc||t.src||(t.getAttribute("srcset")||"").split(",")[0].trim().split(/\\s+/)[0];
if(!s)return;
try{s=new URL(s,document.baseURI).href}catch(_){return}
var list=waiting[s];
if(list){list.push(t);return}
waiting[s]=[t];
parent.postMessage({type:"rgo-preview-missing",src:s},"*")},true);
addEventListener("message",function(e){
var d=e.data;
if(e.source!==parent||!d||d.type!=="rgo-preview-asset"||typeof d.dataUrl!=="string")return;
(waiting[d.src]||[]).forEach(function(el){
if(el.tagName==="SOURCE"&&el.hasAttribute("srcset"))el.srcset=d.dataUrl;
else{if(el.tagName==="IMG")el.removeAttribute("srcset");el.src=d.dataUrl}})});
})();`;
}

/** The page with a base that points at the public site, so its relative
 * files load from there and its links open outside, and the script above. */
export function injectPreview(html: string, scrollY: number): string {
  const tags = `<base href="${SITE_URL}/" target="_blank"><script>${pageScript(scrollY)}</script>`;
  const head = /<head(\s[^>]*)?>/i.exec(html);
  if (head) {
    const at = head.index + head[0].length;
    return html.slice(0, at) + tags + html.slice(at);
  }
  const doctype = /^\s*<!doctype[^>]*>/i.exec(html);
  const at = doctype ? doctype[0].length : 0;
  return html.slice(0, at) + tags + html.slice(at);
}

export const PageMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("rgo-preview-scroll"), y: z.number() }),
  z.object({ type: z.literal("rgo-preview-missing"), src: z.string() }),
]);

export type PageMessage = z.infer<typeof PageMessageSchema>;

/** The vault file behind a picture URL of the page. The site serves media
 * as `/media/<id>` (with `?width=`, `?format=`); a URL ending in a file name
 * from `media.json` also matches. */
export function assetOf(src: string, media: MediaIndex): MediaFile | undefined {
  let url: URL;
  try {
    url = new URL(src, `${SITE_URL}/`);
  } catch {
    return undefined;
  }
  if (url.origin !== SITE_URL) return undefined;
  const id = /^\/media\/(\d+)$/.exec(url.pathname)?.[1];
  if (id) return media.byId.get(Number(id));
  const name = decodeURIComponent(url.pathname.split("/").pop() ?? "");
  return media.byName.get(name);
}

const MIME = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  svg: "image/svg+xml",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
} satisfies Record<string, string>;

export function mimeOf(name: string): string {
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  return (
    new Map<string, string>(Object.entries(MIME)).get(extension) ??
    "application/octet-stream"
  );
}

/** `bytes` as a data URL of the type `name` suggests. */
export function dataUrlOf(name: string, bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < view.length; i += 0x8000) {
    binary += String.fromCharCode(...view.subarray(i, i + 0x8000));
  }
  return `data:${mimeOf(name)};base64,${btoa(binary)}`;
}

/** The header `name` of a response, whatever its case. */
export function headerOf(
  headers: Record<string, string>,
  name: string,
): string | undefined {
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === wanted) return value;
  }
  return undefined;
}
