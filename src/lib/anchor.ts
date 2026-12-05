// A name as a URL fragment: "Visual Studio Code" is "visual-studio-code".
// /uses marks its items with these (data-anchor) and the command menu
// links to them.
export function anchorOf(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
