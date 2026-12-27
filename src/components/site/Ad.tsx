import { AD_PLACES, AD_SIZES, type AdPlace } from '@/lib/ad-places'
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
  if (!ad) return null
  const { shape } = AD_PLACES[place]
  const label = TEXT[language].ad

  return (
    <div
      role="group"
      aria-label={label}
      className={`bg-paper px-4 pt-1 pb-4 print:hidden ${className}`}
    >
      <div className={`mx-auto ${WIDTHS[shape]}`}>
        <p className="text-soft text-right text-[0.75rem] leading-6">{label}</p>
        <div className={HEIGHTS[shape]}>
          {ad.kind === 'google' && <GoogleAd client={ADSENSE_CLIENT} slot={ad.slot} />}
          {ad.kind === 'empty' && (
            <div className="border-soft text-soft text-small grid size-full place-items-center border border-dashed p-2 text-center">
              {TEXT[language].adEmpty} ({AD_SIZES[shape]})
            </div>
          )}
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
