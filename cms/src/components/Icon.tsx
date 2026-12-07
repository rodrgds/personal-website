import { SITE_ICON } from "../site";

/** The mark in the nav: the site's tab icon, the home photo cut round. */
export default function Icon() {
  return (
    <img
      src={SITE_ICON}
      alt=""
      width={24}
      height={24}
      style={{ display: "block", borderRadius: "50%" }}
    />
  );
}
