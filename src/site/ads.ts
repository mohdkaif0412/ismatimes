import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import { env } from '../env'
import { AD_PLACES, type AdPlace } from '../lib/ad-places'
import { toPicture, type Picture } from './cards'

export const ADSENSE_CLIENT = 'ca-pub-4452596205730725'

export type AdContent =
  | {
      kind: 'sold'
      advertiser: string
      link: string | null
      image: Picture
      phoneImage: Picture | null
    }
  | { kind: 'google'; slot: string }
  /** Shows the size of an unsold place. Never on the live website. */
  | { kind: 'empty' }

/** What each ad place shows now: a sold ad first, then Google, otherwise nothing. */
export async function chooseAds(
  payload: Payload,
  isLiveSite: boolean,
  now = new Date(),
): Promise<Partial<Record<AdPlace, AdContent>>> {
  const [settings, sold, slots] = await Promise.all([
    payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: false }),
    payload.find({
      collection: 'ads',
      sort: 'id',
      depth: 1,
      pagination: false,
      overrideAccess: false,
    }),
    payload.find({
      collection: 'ad-slots',
      where: { active: { equals: true } },
      pagination: false,
      overrideAccess: false,
    }),
  ])
  if (!settings.showAds) return {}

  const result: Partial<Record<AdPlace, AdContent>> = {}
  // Pages are made again every minute, so ads that share a place take turns.
  const turn = Math.floor(now.getTime() / 60_000)
  for (const place of Object.keys(AD_PLACES) as AdPlace[]) {
    const ready = sold.docs.flatMap((ad) => {
      const image = toPicture(ad.image)
      return ad.place === place && image
        ? [
            {
              advertiser: ad.advertiser,
              link: ad.link ?? null,
              image,
              phoneImage: toPicture(ad.phoneImage),
            },
          ]
        : []
    })
    const slot = slots.docs.find((item) => item.placement === place)
    if (ready.length) result[place] = { kind: 'sold', ...ready[turn % ready.length] }
    else if (!isLiveSite) result[place] = { kind: 'empty' }
    else if (slot) result[place] = { kind: 'google', slot: slot.adsenseSlot }
  }
  return result
}

/** One database visit per page, however many ads it has. */
export const readAds = cache(async () =>
  chooseAds(await getPayload({ config }), env.APP_ENV === 'production'),
)
