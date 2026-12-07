/** The login screen's mark: the site's name in its serif, orange dot. */
export default function Logo() {
  return (
    <span
      style={{
        fontFamily: "var(--font-serif)",
        fontSize: "2.5rem",
        letterSpacing: "-0.02em",
        color: "var(--theme-elevation-1000)",
      }}
    >
      rgo<span style={{ color: "var(--theme-success-500)" }}>.</span>pt
    </span>
  );
}
