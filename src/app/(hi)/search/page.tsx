import { searchMetadata, SearchPage, type SearchProps } from '@/site/search-page'

export const metadata = searchMetadata('hi')

export default function Page(props: SearchProps) {
  return <SearchPage {...props} language="hi" />
}
