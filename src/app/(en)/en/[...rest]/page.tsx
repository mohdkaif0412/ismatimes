import { notFound } from 'next/navigation'

/** Any address that no other page handles gets a real 404. */
export default function UnknownPage() {
  notFound()
}
