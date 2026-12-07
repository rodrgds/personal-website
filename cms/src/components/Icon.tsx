/** The small mark in the nav: an "r" with the site's orange dot. */
export default function Icon() {
  return (
    <span
      style={{
        fontFamily: "var(--font-serif)",
        display: "inline-flex",
        alignItems: "baseline",
        whiteSpace: "nowrap",
        fontSize: "1.375rem",
        lineHeight: 1,
        color: "var(--theme-elevation-1000)",
      }}
    >
      r<span style={{ color: "var(--theme-success-500)" }}>.</span>
    </span>
  );
}
