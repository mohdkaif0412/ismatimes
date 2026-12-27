// The image is built with an empty database, so its homepage, feeds and sitemaps are empty too.
// This removes those copies. The first visit then makes each page from the real database.
import { readFileSync, rmSync } from 'node:fs'

const { routes } = JSON.parse(readFileSync('.next/prerender-manifest.json', 'utf8'))
const renewed = Object.entries(routes).filter(
  ([, route]) => route.initialRevalidateSeconds !== false,
)
if (!renewed.length) throw new Error('No renewed pages found: has the build changed?')
for (const [address] of renewed) {
  const file = `.next/server/app${address === '/' ? '/index' : address}`
  for (const ending of ['html', 'rsc', 'body', 'meta', 'segments']) {
    rmSync(`${file}.${ending}`, { force: true, recursive: true })
  }
}
console.log(`Pages to make on the first visit: ${renewed.map(([address]) => address).join(' ')}`)
