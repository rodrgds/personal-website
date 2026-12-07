import * as migration_20261207_175425_initial from "./20261207_175425_initial";

export const migrations = [
  {
    up: migration_20261207_175425_initial.up,
    down: migration_20261207_175425_initial.down,
    name: "20261207_175425_initial",
  },
];
