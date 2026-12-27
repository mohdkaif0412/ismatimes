import {
  BlocksFeature,
  BoldFeature,
  FixedToolbarFeature,
  HeadingFeature,
  InlineToolbarFeature,
  ItalicFeature,
  lexicalEditor,
  LinkFeature,
  OrderedListFeature,
  ParagraphFeature,
  SuperscriptFeature,
  UnorderedListFeature,
} from '@payloadcms/richtext-lexical'

import { bodyBlocks } from '../blocks'

const textFeatures = () => [
  ParagraphFeature(),
  HeadingFeature({ enabledHeadingSizes: ['h2', 'h3'] }),
  BoldFeature(),
  ItalicFeature(),
  SuperscriptFeature(),
  UnorderedListFeature(),
  OrderedListFeature(),
  LinkFeature({ enabledCollections: ['articles'] }),
  FixedToolbarFeature(),
  InlineToolbarFeature(),
]

/** For pages: text only. */
export const pageEditor = lexicalEditor({ features: textFeatures() })

/** For stories: text plus photos, quotes, embeds and the other blocks. */
export const storyEditor = lexicalEditor({
  features: [...textFeatures(), BlocksFeature({ blocks: bodyBlocks })],
})
