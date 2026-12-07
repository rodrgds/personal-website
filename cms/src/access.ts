import type { Access, FieldAccess } from "payload";

// Two kinds of user: the admin (Rodrigo, in the admin panel) and the site
// (rgo.pt and its sync jobs, through an API key). The site reads
// everything and writes only the synced data; content is the admin's.

export const ROLES = ["admin", "site"] as const;

export const isAdmin: Access = ({ req }) => req.user?.role === "admin";

export const isAdminField: FieldAccess = ({ req }) =>
  req.user?.role === "admin";

const signedIn: Access = ({ req }) => Boolean(req.user);

/** Posts, CV, lists and the homepage. */
export const CONTENT_ACCESS = {
  read: signedIn,
  readVersions: isAdmin,
  create: isAdmin,
  update: isAdmin,
  delete: isAdmin,
};

/** What the sync jobs and the health endpoint write. */
export const SYNCED_ACCESS = {
  read: signedIn,
  create: signedIn,
  update: signedIn,
  delete: signedIn,
};
