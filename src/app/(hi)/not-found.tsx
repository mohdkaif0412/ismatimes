import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold">यह पेज नहीं मिला</h1>
      <p>
        <Link className="underline" href="/">
          होम पेज पर जाएँ
        </Link>
      </p>
    </main>
  )
}
