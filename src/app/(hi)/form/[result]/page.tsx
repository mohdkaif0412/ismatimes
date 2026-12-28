import { ResultPage, type ResultProps } from '@/site/result-page'
import { TEXT } from '@/site/text'

export { metadata } from '@/site/result-page'
export const dynamicParams = false
export const generateStaticParams = () =>
  Object.keys(TEXT.hi.formResults).map((result) => ({ result }))

export default function Page(props: ResultProps) {
  return <ResultPage {...props} language="hi" />
}
