import Image from 'next/image'

/** Temporary page for steps 1 to 3. The real homepage replaces it in step 4. */
export function SetupPage({ message }: { message: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-6 p-6 text-center">
      <Image src="/brand/ismatimes-logo.png" alt="ISMA TIMES" width={145} height={150} priority />
      <h1 className="text-2xl font-bold">{message}</h1>
    </main>
  )
}
