import * as migration_20261227_065009_initial from './20261227_065009_initial';
import * as migration_20261227_070648_newsroom from './20261227_070648_newsroom';
import * as migration_20261227_073459_old_site from './20261227_073459_old_site';
import * as migration_20261227_074810_story_video from './20261227_074810_story_video';

export const migrations = [
  {
    up: migration_20261227_065009_initial.up,
    down: migration_20261227_065009_initial.down,
    name: '20261227_065009_initial',
  },
  {
    up: migration_20261227_070648_newsroom.up,
    down: migration_20261227_070648_newsroom.down,
    name: '20261227_070648_newsroom',
  },
  {
    up: migration_20261227_073459_old_site.up,
    down: migration_20261227_073459_old_site.down,
    name: '20261227_073459_old_site',
  },
  {
    up: migration_20261227_074810_story_video.up,
    down: migration_20261227_074810_story_video.down,
    name: '20261227_074810_story_video'
  },
];
