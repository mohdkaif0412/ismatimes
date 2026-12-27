'use client'

import { ErrorNotice } from '@/components/site/ErrorNotice'

export default function ErrorPage({ retry }: { retry: () => void }) {
  return <ErrorNotice language="hi" retry={retry} />
}
