import * as migration_20261227_065009_initial from './20261227_065009_initial';
import * as migration_20261227_070648_newsroom from './20261227_070648_newsroom';
import * as migration_20261227_073459_old_site from './20261227_073459_old_site';
import * as migration_20261227_074810_story_video from './20261227_074810_story_video';
import * as migration_20261227_082702_income from './20261227_082702_income';
import * as migration_20261227_091128_reader_tools from './20261227_091128_reader_tools';
import * as migration_20261227_123819_cloud_storage_fields from './20261227_123819_cloud_storage_fields';
import * as migration_20261227_140621_exclusive_label from './20261227_140621_exclusive_label';
import * as migration_20261227_154348_english_descriptions from './20261227_154348_english_descriptions';
import * as migration_20261227_154740_topic_explainer from './20261227_154740_topic_explainer';
import * as migration_20261227_155219_gemini_switch from './20261227_155219_gemini_switch';
import * as migration_20261227_160832_photo_shapes from './20261227_160832_photo_shapes';
import * as migration_20261227_194427_newsletter_failures from './20261227_194427_newsletter_failures';
import * as migration_20261227_195146_upright_videos from './20261227_195146_upright_videos';
import * as migration_20261228_045609_second_steps from './20261228_045609_second_steps';
import * as migration_20261228_054422_english_pages from './20261228_054422_english_pages';
import * as migration_20261229_180854_pib_drafts from './20261229_180854_pib_drafts';
import * as migration_20261230_093627_un_news_drafts from './20261230_093627_un_news_drafts';
import * as migration_20261230_142200_free_sources from './20261230_142200_free_sources';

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
    name: '20261227_074810_story_video',
  },
  {
    up: migration_20261227_082702_income.up,
    down: migration_20261227_082702_income.down,
    name: '20261227_082702_income',
  },
  {
    up: migration_20261227_091128_reader_tools.up,
    down: migration_20261227_091128_reader_tools.down,
    name: '20261227_091128_reader_tools',
  },
  {
    up: migration_20261227_123819_cloud_storage_fields.up,
    down: migration_20261227_123819_cloud_storage_fields.down,
    name: '20261227_123819_cloud_storage_fields',
  },
  {
    up: migration_20261227_140621_exclusive_label.up,
    down: migration_20261227_140621_exclusive_label.down,
    name: '20261227_140621_exclusive_label',
  },
  {
    up: migration_20261227_154348_english_descriptions.up,
    down: migration_20261227_154348_english_descriptions.down,
    name: '20261227_154348_english_descriptions',
  },
  {
    up: migration_20261227_154740_topic_explainer.up,
    down: migration_20261227_154740_topic_explainer.down,
    name: '20261227_154740_topic_explainer',
  },
  {
    up: migration_20261227_155219_gemini_switch.up,
    down: migration_20261227_155219_gemini_switch.down,
    name: '20261227_155219_gemini_switch',
  },
  {
    up: migration_20261227_160832_photo_shapes.up,
    down: migration_20261227_160832_photo_shapes.down,
    name: '20261227_160832_photo_shapes',
  },
  {
    up: migration_20261227_194427_newsletter_failures.up,
    down: migration_20261227_194427_newsletter_failures.down,
    name: '20261227_194427_newsletter_failures',
  },
  {
    up: migration_20261227_195146_upright_videos.up,
    down: migration_20261227_195146_upright_videos.down,
    name: '20261227_195146_upright_videos',
  },
  {
    up: migration_20261228_045609_second_steps.up,
    down: migration_20261228_045609_second_steps.down,
    name: '20261228_045609_second_steps',
  },
  {
    up: migration_20261228_054422_english_pages.up,
    down: migration_20261228_054422_english_pages.down,
    name: '20261228_054422_english_pages',
  },
  {
    up: migration_20261229_180854_pib_drafts.up,
    down: migration_20261229_180854_pib_drafts.down,
    name: '20261229_180854_pib_drafts',
  },
  {
    up: migration_20261230_093627_un_news_drafts.up,
    down: migration_20261230_093627_un_news_drafts.down,
    name: '20261230_093627_un_news_drafts',
  },
  {
    up: migration_20261230_142200_free_sources.up,
    down: migration_20261230_142200_free_sources.down,
    name: '20261230_142200_free_sources'
  },
];
