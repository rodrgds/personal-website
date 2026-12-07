import * as migration_20261207_175425_initial from './20261207_175425_initial';
import * as migration_20261207_194720_about_on_homepage from './20261207_194720_about_on_homepage';

export const migrations = [
  {
    up: migration_20261207_175425_initial.up,
    down: migration_20261207_175425_initial.down,
    name: '20261207_175425_initial',
  },
  {
    up: migration_20261207_194720_about_on_homepage.up,
    down: migration_20261207_194720_about_on_homepage.down,
    name: '20261207_194720_about_on_homepage'
  },
];
