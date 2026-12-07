import path from "node:path";
import { fileURLToPath } from "node:url";

import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

const dirname = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  turbopack: { root: dirname },
  agentRules: false,
  redirects: async () => [
    { source: "/", destination: "/admin", permanent: false },
  ],
};

export default withPayload(nextConfig, { devBundleServerPackages: false });
