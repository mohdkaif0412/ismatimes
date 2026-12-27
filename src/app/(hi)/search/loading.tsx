import { SearchSkeleton } from '@/components/site/Skeleton'
import { TEXT } from '@/site/text'

// Only here. On stories and lists it would turn a real 404 into a normal page.
export default function Loading() {
  return <SearchSkeleton title={TEXT.hi.search} label={TEXT.hi.loading} />
}
