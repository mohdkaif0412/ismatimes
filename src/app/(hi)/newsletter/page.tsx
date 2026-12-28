import { newsletterMetadata, NewsletterPage, type NewsletterProps } from '@/site/newsletter-page'

export const metadata = newsletterMetadata('hi')

export default function Page(props: NewsletterProps) {
  return <NewsletterPage {...props} language="hi" />
}
