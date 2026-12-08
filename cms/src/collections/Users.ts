import type { CollectionConfig } from "payload";

import { isAdmin, isAdminField, ROLES } from "../access";

/** The admin logs in here; the site and its sync jobs use the `site` user's
 * API key, which can read everything but only write the synced data. */
export const Users: CollectionConfig = {
  slug: "users",
  // Signed in for 30 days (Payload's default is 2 hours); the admin renews
  // the token while it is open.
  auth: { useAPIKey: true, tokenExpiration: 60 * 60 * 24 * 30 },
  access: {
    admin: ({ req }) => req.user?.role === "admin",
    read: isAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  admin: {
    group: "Settings",
    useAsTitle: "email",
    defaultColumns: ["email", "role", "updatedAt"],
  },
  fields: [
    {
      name: "role",
      type: "select",
      required: true,
      defaultValue: "admin",
      options: [...ROLES],
      access: { update: isAdminField },
      admin: { description: "site: the API user rgo.pt reads with." },
    },
  ],
};
