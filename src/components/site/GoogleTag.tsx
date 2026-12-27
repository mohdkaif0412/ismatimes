import config from '@payload-config'
import { getPayload } from 'payload'

import { env } from '@/env'
import { InlineScript } from './InlineScript'

const TAG = 'GT-W6VMF3K3'
const MANAGER = 'GTM-KX7WQWL'

/** Countries where Google may store nothing before the visitor agrees. */
const ASK_FIRST =
  'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(
    ' ',
  )

/** Waits until the story is on the screen, so counting readers never slows the page down. */
export const googleCode = (withManager: boolean) => `window.dataLayer=window.dataLayer||[];
function gtag(){dataLayer.push(arguments)}
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',region:${JSON.stringify(ASK_FIRST)}});
gtag('js',new Date());gtag('config','${TAG}');
${withManager ? `dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});` : ''}
addEventListener('load',function(){setTimeout(function(){${JSON.stringify([
  `gtag/js?id=${TAG}`,
  ...(withManager ? [`gtm.js?id=${MANAGER}`] : []),
])}.forEach(function(p){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/'+p;document.head.append(s)})},1500)})`

/** Only on the live domain. Development and staging never send anything to Google. */
export async function GoogleTag() {
  if (env.APP_ENV !== 'production') return null
  const payload = await getPayload({ config })
  const settings = await payload.findGlobal({
    slug: 'site-settings',
    depth: 0,
    overrideAccess: false,
  })
  return <InlineScript code={googleCode(Boolean(settings.loadTagManager))} />
}
