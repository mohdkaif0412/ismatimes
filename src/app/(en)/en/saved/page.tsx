import { SavedPage, savedMetadata } from '@/site/saved-page'

export const metadata = savedMetadata('en')
export const revalidate = 60

export default function Page() {
  return <SavedPage language="en" />
}
