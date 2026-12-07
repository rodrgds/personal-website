"use client";

import type { CheckboxFieldClient, DefaultCellComponentProps } from "payload";

/** A checkbox column: a mark when on, nothing when off. */
export default function CheckCell({
  cellData,
}: DefaultCellComponentProps<CheckboxFieldClient>) {
  return cellData ? <span className="cms-check">✓</span> : null;
}
