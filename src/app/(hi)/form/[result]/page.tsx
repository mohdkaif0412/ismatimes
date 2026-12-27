import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { buttonStyle, Notice } from '@/components/site/Notice'
import type { FormResult } from '@/lib/server/form'
import { TEXT } from '@/site/text'

type Props = { params: Promise<{ result: string }> }

const RESULTS = TEXT.hi.formResults
export const dynamicParams = false
export const generateStaticParams = () => Object.keys(RESULTS).map((result) => ({ result }))
export const metadata: Metadata = { title: 'ISMA TIMES', robots: { index: false, follow: false } }

/** What happened after a form was sent. In both languages, because English readers land here too. */
export default async function ResultPage({ params }: Props) {
  const { result } = await params
  if (!(result in RESULTS)) notFound()
  const [title, text] = RESULTS[result as FormResult]
  const [titleEnglish, textEnglish] = TEXT.en.formResults[result as FormResult]
  return (
    <Notice heading="h1" title={title} text={text}>
      <p lang="en" className="text-soft font-system mb-6">
        {titleEnglish}. {textEnglish}
      </p>
      <Link href="/" prefetch={false} className={buttonStyle}>
        {TEXT.hi.goHome}
      </Link>
    </Notice>
  )
}
