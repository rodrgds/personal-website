// Hover scenes: small animated cards a link can play when hovered, in place
// of its preview. The CMS offers them on every link ("Hover animation") and
// the site plays them (src/lib/scenes.ts). The site imports this file, so it
// stays plain TypeScript with no Payload imports. A new scene is an entry
// here and its code in src/lib/scenes/.

export const HOVER_SCENES = {
  "cv-folder": "CV dragged into a folder",
} as const;

export type HoverScene = keyof typeof HOVER_SCENES;

export function isHoverScene(name: string | undefined): name is HoverScene {
  return name !== undefined && Object.hasOwn(HOVER_SCENES, name);
}
