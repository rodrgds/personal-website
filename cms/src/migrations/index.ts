import * as migration_20261207_175425_initial from './20261207_175425_initial';
import * as migration_20261207_194720_about_on_homepage from './20261207_194720_about_on_homepage';
import * as migration_20261207_210925_consistent_content from './20261207_210925_consistent_content';
import * as migration_20261207_210929_drop_katex from './20261207_210929_drop_katex';
import * as migration_20261207_213818_font_samples from './20261207_213818_font_samples';
import * as migration_20261207_214842_font_samples_as_html from './20261207_214842_font_samples_as_html';
import * as migration_20261207_215505_restore_fonts_update from './20261207_215505_restore_fonts_update';
import * as migration_20261207_221559_drop_homepage_image_alt from './20261207_221559_drop_homepage_image_alt';
import * as migration_20261208_131149_drop_homepage_writings_heading from './20261208_131149_drop_homepage_writings_heading';
import * as migration_20261208_133000_cv_entry_versions from './20261208_133000_cv_entry_versions';

export const migrations = [
  {
    up: migration_20261207_175425_initial.up,
    down: migration_20261207_175425_initial.down,
    name: '20261207_175425_initial',
  },
  {
    up: migration_20261207_194720_about_on_homepage.up,
    down: migration_20261207_194720_about_on_homepage.down,
    name: '20261207_194720_about_on_homepage',
  },
  {
    up: migration_20261207_210925_consistent_content.up,
    down: migration_20261207_210925_consistent_content.down,
    name: '20261207_210925_consistent_content',
  },
  {
    up: migration_20261207_210929_drop_katex.up,
    down: migration_20261207_210929_drop_katex.down,
    name: '20261207_210929_drop_katex',
  },
  {
    up: migration_20261207_213818_font_samples.up,
    down: migration_20261207_213818_font_samples.down,
    name: '20261207_213818_font_samples',
  },
  {
    up: migration_20261207_214842_font_samples_as_html.up,
    down: migration_20261207_214842_font_samples_as_html.down,
    name: '20261207_214842_font_samples_as_html',
  },
  {
    up: migration_20261207_215505_restore_fonts_update.up,
    down: migration_20261207_215505_restore_fonts_update.down,
    name: '20261207_215505_restore_fonts_update',
  },
  {
    up: migration_20261207_221559_drop_homepage_image_alt.up,
    down: migration_20261207_221559_drop_homepage_image_alt.down,
    name: '20261207_221559_drop_homepage_image_alt',
  },
  {
    up: migration_20261208_131149_drop_homepage_writings_heading.up,
    down: migration_20261208_131149_drop_homepage_writings_heading.down,
    name: '20261208_131149_drop_homepage_writings_heading'
  },
  {
    up: migration_20261208_133000_cv_entry_versions.up,
    down: migration_20261208_133000_cv_entry_versions.down,
    name: '20261208_133000_cv_entry_versions',
  },
];
