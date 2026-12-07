// Types Payload's own API with this config's collections. payload-types.ts
// leaves this out (`typescript.declare: false`) because the site imports
// that file and has no `payload` module to extend.
import type { Config } from "./payload-types";

declare module "payload" {
  export interface GeneratedTypes extends Config {}
}
