import type { BeforeListTableServerProps } from "payload";

import type { Media, Use } from "../payload-types";

interface Node {
  use: Use;
  children: Node[];
}

const thumbnail = (logo: Use["logo"]) =>
  isMedia(logo) ? (logo.sizes?.thumbnail?.url ?? logo.url) : undefined;

function isMedia(value: Use["logo"]): value is Media {
  return value !== null && value !== undefined && typeof value === "object";
}

const parentId = (parent: Use["parent"]) =>
  isUse(parent) ? parent.id : (parent ?? undefined);

function isUse(value: Use["parent"]): value is Use {
  return value !== null && value !== undefined && typeof value === "object";
}

function Item({ node }: { node: Node }) {
  const { use, children } = node;
  const logo = thumbnail(use.logo);
  const row = (
    <span className="uses-tree__row">
      {logo ? <img src={logo} alt="" className="uses-tree__logo" /> : null}
      <a href={`/admin/collections/uses/${use.id}`}>{use.name}</a>
      {use.description ? (
        <span className="uses-tree__note">{use.description}</span>
      ) : null}
      {use.hidden ? <span className="uses-tree__badge">hidden</span> : null}
    </span>
  );
  if (children.length === 0) return <li>{row}</li>;
  return (
    <li>
      <details open>
        <summary>
          {row}
          <span className="uses-tree__count">{children.length}</span>
        </summary>
        <ul>
          {children.map((child) => (
            <Item key={child.use.id} node={child} />
          ))}
        </ul>
      </details>
    </li>
  );
}

/** The /uses tree above the table: sections, then items and what sits
 * under them, in the site's order. */
export default async function UsesTree({
  payload,
}: BeforeListTableServerProps) {
  const { docs } = await payload.find({
    collection: "uses",
    depth: 1,
    pagination: false,
    sort: "_order",
  });
  const nodes = new Map<number, Node>(
    docs.map((use) => [use.id, { use, children: [] }]),
  );
  const roots: Node[] = [];
  for (const node of nodes.values()) {
    const parent = parentId(node.use.parent);
    const into = parent ? nodes.get(parent)?.children : undefined;
    (into ?? roots).push(node);
  }
  const sections = new Map<string, Node[]>();
  for (const root of roots) {
    const name = [root.use.section, root.use.subsection]
      .filter(Boolean)
      .join(" · ");
    sections.set(name, [...(sections.get(name) ?? []), root]);
  }

  return (
    <details className="uses-tree" open>
      <summary>
        Tree <span className="uses-tree__count">{docs.length}</span>
      </summary>
      {[...sections].map(([name, items]) => (
        <section key={name}>
          <h3>{name || "No section"}</h3>
          <ul>
            {items.map((node) => (
              <Item key={node.use.id} node={node} />
            ))}
          </ul>
        </section>
      ))}
    </details>
  );
}
