import { newsletterMetadata, NewsletterPage, type NewsletterProps } from '@/site/newsletter-page'

export const metadata = newsletterMetadata('en')

export default function Page(props: NewsletterProps) {
  return <NewsletterPage {...props} language="en" />
}
