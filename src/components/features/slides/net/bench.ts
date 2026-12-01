// Bancada 7 of the FEUP RCOM lab: interfaces and routes as configured for
// Lab 2. MAC addresses come from the group's own Wireshark captures.

export interface Iface {
  /** Short name shown under a value. */
  name: string;
  mac?: string;
  ip?: string;
}

const IFACE_LIST = {
  tux73: { name: "tux73", mac: "ec:75:0c:c2:3c:ab", ip: "172.16.70.1" },
  "tux74.e1": {
    name: "tux74.e1",
    mac: "ec:75:0c:c2:26:6a",
    ip: "172.16.70.254",
  },
  "tux74.e2": {
    name: "tux74.e2",
    mac: "ec:75:0c:c2:2d:ca",
    ip: "172.16.71.253",
  },
  tux72: { name: "tux72", mac: "ec:75:0c:c2:3c:d1", ip: "172.16.71.1" },
  "rc.e2": { name: "RC.ether2", mac: "74:4d:28:eb:18:d0", ip: "172.16.71.254" },
  "rc.e1": { name: "RC.ether1", ip: "172.16.1.79" },
  ftp: { name: "servidor FTP", ip: "172.16.1.10" },
  "lab.gw": { name: "router do lab", ip: "172.16.1.254" },
  broadcast: { name: "broadcast", mac: "ff:ff:ff:ff:ff:ff" },
  zero: { name: "ainda não sabe", mac: "00:00:00:00:00:00" },
} satisfies Record<string, Iface>;

export const IFACES = new Map(Object.entries(IFACE_LIST));

export interface Resolved {
  value: string;
  alias?: string;
  /** The interface is known but this address was never captured. */
  unknown?: boolean;
}

/** Resolves "tux73" to its MAC or IP; anything else is shown as written. */
export function resolve(value: string, kind: "mac" | "ip"): Resolved {
  const iface: Iface | undefined = IFACES.get(value);
  if (!iface) return { value };
  const address = iface[kind];
  if (address) return { value: address, alias: iface.name };
  return { value: iface.name, unknown: true };
}

export interface Route {
  dest: string;
  len: number;
  /** Next hop; omitted for a directly connected network. */
  gw?: string;
  iface: string;
  note?: string;
}

/** Routing tables after experiment 4 (before the ICMP redirect tests). */
export const ROUTES = {
  tux73: [
    { dest: "10.227.20.0", len: 24, iface: "if_mng", note: "gestão" },
    { dest: "172.16.70.0", len: 24, iface: "if_e1" },
    { dest: "172.16.71.0", len: 24, gw: "172.16.70.254", iface: "if_e1" },
    { dest: "172.16.1.0", len: 24, gw: "172.16.70.254", iface: "if_e1" },
  ],
  tux74: [
    { dest: "10.227.20.0", len: 24, iface: "if_mng", note: "gestão" },
    { dest: "172.16.70.0", len: 24, iface: "if_e1" },
    { dest: "172.16.71.0", len: 24, iface: "if_e2" },
    { dest: "172.16.1.0", len: 24, gw: "172.16.71.254", iface: "if_e2" },
  ],
  tux72: [
    { dest: "10.227.20.0", len: 24, iface: "if_mng", note: "gestão" },
    { dest: "172.16.71.0", len: 24, iface: "if_e1" },
    { dest: "172.16.70.0", len: 24, gw: "172.16.71.253", iface: "if_e1" },
    { dest: "172.16.1.0", len: 24, gw: "172.16.71.254", iface: "if_e1" },
  ],
  RC: [
    { dest: "0.0.0.0", len: 0, gw: "172.16.1.254", iface: "ether1" },
    { dest: "172.16.1.0", len: 24, iface: "ether1" },
    { dest: "172.16.70.0", len: 24, gw: "172.16.71.253", iface: "ether2" },
    { dest: "172.16.71.0", len: 24, iface: "ether2" },
    { dest: "192.168.88.0", len: 24, iface: "bridge", note: "omissão" },
  ],
} satisfies Record<string, Route[]>;
