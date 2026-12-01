// Shapes for <Topo>; kept in TypeScript so decks can share topologies.

export type MarkColor =
  | "red"
  | "orange"
  | "yellow"
  | "green"
  | "cyan"
  | "blue"
  | "purple"
  | "magenta";

export interface TopoNode {
  id: string;
  /** Centre, in pixels from the figure's top-left corner. */
  x: number;
  y: number;
  label?: string;
  /** Smaller lines under the label; "\n" separates lines. */
  sub?: string;
  /** A bus is a subnet drawn as a line of length w centred on x. */
  kind?: "host" | "router" | "switch" | "server" | "cloud" | "bus" | "port";
  w?: number;
  h?: number;
  color?: MarkColor;
  /** Step range while the node is highlighted. */
  focus?: string;
  /** Step range while the node is visible. */
  show?: string;
}

export interface TopoLink {
  from: string;
  to: string;
  /** Where the link taps a bus end, as an x coordinate. */
  tap?: number;
  via?: [number, number][];
  color?: MarkColor;
  label?: string;
  dashed?: boolean;
  /** Used for packet paths but not drawn. */
  hidden?: boolean;
  show?: string;
}

export interface TopoPacket {
  /** Step at which it travels; a number means that step only. */
  at: number | string;
  path: string[];
  color?: MarkColor;
  label?: string;
  /** Seconds to wait after the step starts. */
  delay?: number;
  /** Pixels per second. */
  speed?: number;
  /** Step range while the route it took stays drawn. */
  trail?: string;
  /** Stay at the destination instead of fading out. */
  stay?: boolean;
}

export interface TopoNote {
  at?: number | string;
  x: number;
  y: number;
  /** Text between backticks renders as code. */
  text: string;
  color?: MarkColor;
  align?: "left" | "center" | "right";
  size?: "sm" | "md";
}

export interface TopoRegion {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  color?: MarkColor;
  show?: string;
}
