import { listMetadata, ListRoute } from '@/site/list-route'

type Props = { params: Promise<{ path: string[] }> }
const list = { kind: 'category', language: 'hi' } as const

// Made on the first visit, then kept. Renewed at most once a minute, or at once after a change.
export const revalidate = 60
export const generateStaticParams = () => []

export const generateMetadata = async ({ params }: Props) =>
  listMetadata({ ...list, path: (await params).path })

export default async function Page({ params }: Props) {
  return <ListRoute {...list} path={(await params).path} />
}
