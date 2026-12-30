import type { Origin } from '../incoming/origins'
import type { Source } from '../incoming/source'
import { globalVoices } from './global-voices'
import { mongabayHindi, mongabayIndia } from './mongabay'
import { rbi } from './rbi'
import { unNews } from './un-news'

export const SOURCES: Record<Origin, Source> = {
  'global-voices': globalVoices,
  'mongabay-india': mongabayIndia,
  'mongabay-hindi': mongabayHindi,
  'un-news': unNews,
  rbi,
}
