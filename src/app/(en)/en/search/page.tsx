import { searchMetadata, SearchPage, type SearchProps } from '@/site/search-page'

export const metadata = searchMetadata('en')

export default function Page(props: SearchProps) {
  return <SearchPage {...props} language="en" />
}
