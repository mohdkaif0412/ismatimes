import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p>
        <Link className="underline" href="/en/">
          Go to the English home page
        </Link>
      </p>
    </main>
  )
}
