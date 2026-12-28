import { AD_PLACES, type AdPlace } from '@/lib/ad-places'
import { ADSENSE_CLIENT, readAds } from '@/site/ads'
import { TEXT, type Language } from '@/site/text'
import { GoogleAd } from './GoogleAd'

/** The space is held before anything loads. */
const WIDTHS = {
  banner: 'max-w-[320px] md:max-w-[970px]',
  box: 'max-w-[300px]',
  tall: 'max-w-[300px]',
}
const HEIGHTS = { banner: 'h-[100px] md:h-[120px]', box: 'h-[250px]', tall: 'h-[600px]' }

/** So that a page can lay out its rows with or without the ad. */
export async function hasAd(place: AdPlace) {
  const ad = (await readAds())[place]
  return Boolean(ad && ad.kind !== 'empty')
}

/** One ad place. Shows nothing at all when there is no ad for it. */
export async function Ad({
  place,
  language,
  className = '',
}: {
  place: AdPlace
  language: Language
  className?: string
}) {
  const ad = (await readAds())[place]
  // An unsold place shows nothing, not even while testing: an empty frame only looks broken.
  if (!ad || ad.kind === 'empty') return null
  const { shape } = AD_PLACES[place]
  const label = TEXT[language].ad

  return (
    <div
      role="group"
      data-no-voice=""
      aria-label={label}
      className={`bg-paper px-4 pt-1.5 pb-4 print:hidden ${className}`}
    >
      <div className={`mx-auto ${WIDTHS[shape]}`}>
        <p className="text-soft text-center text-[0.75rem] leading-6">{label}</p>
        <div className={HEIGHTS[shape]}>
          {ad.kind === 'google' && <GoogleAd client={ADSENSE_CLIENT} slot={ad.slot} />}
          {ad.kind === 'sold' && <SoldAd ad={ad} />}
        </div>
      </div>
    </div>
  )
}

function SoldAd({
  ad,
}: {
  ad: Extract<NonNullable<Awaited<ReturnType<typeof readAds>>[AdPlace]>, { kind: 'sold' }>
}) {
  const picture = (
    <picture className="block size-full">
      {ad.phoneImage && (
        <source
          media="(width < 48rem)"
          type="image/avif"
          srcSet={ad.phoneImage.avif}
          sizes="320px"
        />
      )}
      {ad.phoneImage && (
        <source media="(width < 48rem)" srcSet={ad.phoneImage.webp} sizes="320px" />
      )}
      <source type="image/avif" srcSet={ad.image.avif} sizes="(width < 48rem) 320px, 970px" />
      <img
        src={ad.image.fallback}
        srcSet={ad.image.webp}
        sizes="(width < 48rem) 320px, 970px"
        alt={ad.image.alt || ad.advertiser}
        width={ad.image.width}
        height={ad.image.height}
        loading="lazy"
        decoding="async"
        className="size-full object-contain"
      />
    </picture>
  )
  if (!ad.link) return picture
  // "sponsored" tells search engines that this link was paid for, which Google requires.
  return (
    <a href={ad.link} rel="sponsored nofollow noopener" target="_blank" className="block size-full">
      {picture}
    </a>
  )
}
