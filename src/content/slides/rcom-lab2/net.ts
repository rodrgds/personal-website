// Shared drawings of bancada 7 for the RCOM Lab 2 deck.
import type {
  TopoLink,
  TopoNode,
} from "../../../components/features/slides/net/types";

/** The logical network, drawn like the lab guide: subnets as lines. */
export const LOGICAL_NODES: TopoNode[] = [
  {
    id: "net70",
    kind: "bus",
    x: 300,
    y: 300,
    w: 520,
    label: "172.16.70.0/24",
    sub: "bridge70",
    color: "blue",
  },
  {
    id: "net71",
    kind: "bus",
    x: 980,
    y: 300,
    w: 480,
    label: "172.16.71.0/24",
    sub: "bridge71",
    color: "green",
  },
  {
    id: "net1",
    kind: "bus",
    x: 1530,
    y: 300,
    w: 260,
    label: "172.16.1.0/24",
    sub: "rede do lab",
    color: "purple",
  },
  {
    id: "tux73",
    x: 300,
    y: 455,
    label: "tux73",
    sub: "172.16.70.1\nec:75:0c:c2:3c:ab",
  },
  {
    id: "tux74",
    x: 650,
    y: 125,
    kind: "router",
    label: "tux74",
    sub: "e1 172.16.70.254\ne2 172.16.71.253",
  },
  {
    id: "tux72",
    x: 980,
    y: 455,
    label: "tux72",
    sub: "172.16.71.1\nec:75:0c:c2:3c:d1",
  },
  {
    id: "rc",
    x: 1290,
    y: 125,
    kind: "router",
    label: "RC",
    sub: "e2 172.16.71.254\ne1 172.16.1.79",
  },
  {
    id: "ftp",
    x: 1530,
    y: 455,
    kind: "server",
    label: "servidor FTP",
    sub: "172.16.1.10",
  },
  {
    id: "labgw",
    x: 1596,
    y: 125,
    kind: "cloud",
    label: "lab",
    sub: ".1.254",
  },
];

export const LOGICAL_LINKS: TopoLink[] = [
  { from: "tux73", to: "net70" },
  { from: "tux74", to: "net70" },
  { from: "tux74", to: "net71" },
  { from: "tux72", to: "net71" },
  { from: "rc", to: "net71" },
  { from: "rc", to: "net1" },
  { from: "ftp", to: "net1" },
  { from: "labgw", to: "net1", tap: 1650, via: [[1650, 125]] },
];

/**
 * The logical network with only the given nodes. Each node appears at its
 * step (0 = from the start); a link appears with its later end, unless
 * `linkAt` names it as "from-to".
 */
export function staged(
  nodeAt: Record<string, number>,
  linkAt: Record<string, number> = {},
) {
  const show = (at: number) => (at > 0 ? String(at) : undefined);
  return {
    nodes: LOGICAL_NODES.filter((node) => node.id in nodeAt).map((node) => ({
      ...node,
      show: show(nodeAt[node.id]),
    })),
    links: LOGICAL_LINKS.filter(
      (link) => link.from in nodeAt && link.to in nodeAt,
    ).map((link) => ({
      ...link,
      show: show(
        linkAt[`${link.from}-${link.to}`] ??
          Math.max(nodeAt[link.from], nodeAt[link.to]),
      ),
    })),
  };
}

/** Every node of the logical network, visible from the start. */
export const ALL = staged({
  net70: 0,
  net71: 0,
  net1: 0,
  tux73: 0,
  tux74: 0,
  tux72: 0,
  rc: 0,
  ftp: 0,
});

const PORT_Y = 300;
const FABRIC_Y = 380;
const PORTS = {
  e2: 300,
  e3: 620,
  e4: 900,
  e1: 1120,
  e5: 1380,
} satisfies Record<string, number>;
type Port = keyof typeof PORTS;

/** The white switch with its five lab ports, grouped by bridge. */
export const SWITCH_NODES: TopoNode[] = [
  {
    id: "switch",
    kind: "switch",
    x: 840,
    y: 360,
    w: 1440,
    h: 200,
    label: "switch branco · CRS326",
  },
  ...Object.entries(PORTS).map(([id, x]): TopoNode => ({
    id,
    x,
    y: PORT_Y,
    kind: "port",
    label: id.replace("e", "ether"),
  })),
  { id: "tux73", x: 300, y: 80, label: "tux73", sub: "…3c:ab" },
  {
    id: "tux74",
    x: 760,
    y: 80,
    label: "tux74",
    sub: "e1 …26:6a · e2 …2d:ca",
  },
  { id: "tux72", x: 1120, y: 80, label: "tux72", sub: "…3c:d1" },
  { id: "rc", x: 1380, y: 80, label: "RC", sub: "…18:d0" },
];

const fabric = (a: Port, b: Port): TopoLink => ({
  from: a,
  to: b,
  hidden: true,
  via: [
    [PORTS[a], FABRIC_Y],
    [PORTS[b], FABRIC_Y],
  ],
});

export const SWITCH_LINKS: TopoLink[] = [
  { from: "tux73", to: "e2" },
  { from: "tux74", to: "e3", via: [[620, 80]] },
  { from: "tux74", to: "e4", via: [[900, 80]] },
  { from: "tux72", to: "e1" },
  { from: "rc", to: "e5" },
  ...(["e2", "e3", "e4", "e1", "e5"] as const).flatMap((a, index, all) =>
    all.slice(index + 1).map((b) => fabric(a, b)),
  ),
];

/** The two bridges drawn inside the switch. */
export const BRIDGES = [
  { x: 170, y: 272, w: 560, h: 170, label: "bridge70", color: "blue" as const },
  {
    x: 780,
    y: 272,
    w: 690,
    h: 170,
    label: "bridge71",
    color: "green" as const,
  },
];

/** The switch as it was in experiment 2: no RC, tux74 only on bridge70. */
export const EXP2 = {
  nodes: SWITCH_NODES.filter((node) => !["rc", "e4", "e5"].includes(node.id)),
  links: SWITCH_LINKS.filter(
    (link) =>
      ![link.from, link.to].some((id) => ["rc", "e4", "e5"].includes(id)),
  ),
};
