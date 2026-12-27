import * as migration_20261227_065009_initial from './20261227_065009_initial';

export const migrations = [
  {
    up: migration_20261227_065009_initial.up,
    down: migration_20261227_065009_initial.down,
    name: '20261227_065009_initial'
  },
];
