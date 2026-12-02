import { BACK_MUSCLES, FRONT_MUSCLES } from "body-muscles";

import { svg } from "./dom";

// Hevy muscle group per region id prefix (same mapping as MuscleHeatmap.svelte).
const REGION_PREFIXES: Array<[string, string[]]> = [
  ["abdominals", ["abs-", "obliques-", "serratus-anterior-"]],
  ["shoulders", ["shoulder-", "deltoid-rear-"]],
  ["biceps", ["biceps-"]],
  ["triceps", ["triceps-"]],
  ["forearms", ["forearm-", "forearm-flexors-", "forearm-extensors-"]],
  ["quadriceps", ["quads-"]],
  ["hamstrings", ["hamstrings-"]],
  ["calves", ["calves-", "tibialis-anterior-"]],
  ["glutes", ["gluteus-maximus-"]],
  ["abductors", ["gluteus-medius-"]],
  ["adductors", ["adductors-"]],
  ["lats", ["lats-"]],
  ["upper_back", ["traps-mid-", "traps-lower-"]],
  ["traps", ["traps-upper-"]],
  ["lower_back", ["lower-back-", "spine"]],
  ["chest", ["chest-"]],
  ["neck", ["neck-", "nape"]],
];

function groupFor(regionId: string): string | null {
  for (const [group, prefixes] of REGION_PREFIXES) {
    if (prefixes.some((prefix) => regionId.startsWith(prefix))) return group;
  }
  return null;
}

export function renderMuscles(
  values: Map<string, number>,
  unit: string,
): HTMLElement {
  const max = Math.max(0, ...values.values());
  const wrap = document.createElement("div");
  wrap.className = "db-muscles";
  const views = [
    { label: "Front", viewBox: "0 0 35 93", regions: FRONT_MUSCLES },
    { label: "Back", viewBox: "37 0 35 93", regions: BACK_MUSCLES },
  ];
  for (const view of views) {
    const figure = document.createElement("figure");
    const root = svg("svg", {
      viewBox: view.viewBox,
      role: "img",
      "aria-label": `${view.label} muscles`,
    });
    for (const region of view.regions) {
      const group = groupFor(region.id);
      const value = group ? (values.get(group) ?? 0) : 0;
      const share = max > 0 ? value / max : 0;
      const fill =
        value > 0
          ? `color-mix(in srgb, var(--accent) ${Math.round(20 + share * 80)}%, transparent)`
          : "color-mix(in srgb, currentColor 10%, transparent)";
      const path = svg("path", {
        d: region.path,
        fill,
        stroke: "currentColor",
        "stroke-opacity": 0.35,
        "stroke-width": 0.15,
      });
      path.append(
        svg(
          "title",
          {},
          group
            ? `${group.replaceAll("_", " ")}: ${value.toLocaleString("en")} ${unit}`
            : `${region.name}: not tracked`,
        ),
      );
      root.append(path);
    }
    figure.append(
      root,
      Object.assign(document.createElement("figcaption"), {
        textContent: view.label,
      }),
    );
    wrap.append(figure);
  }
  return wrap;
}
