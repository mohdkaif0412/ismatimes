import { createServer, connect, type AddressInfo, type Socket } from 'node:net'

/**
 * Stands between the website and the test database. While it is paused, the database hangs: every
 * line stays open, but nobody answers. That is worse than a database that is off.
 */
export async function pausableDatabase(databaseUrl: string) {
  const target = new URL(databaseUrl)
  const pairs = new Set<[Socket, Socket]>()
  let isPaused = false
  const server = createServer((near) => {
    const far = connect(Number(target.port || 5432), target.hostname)
    const pair: [Socket, Socket] = [near, far]
    pairs.add(pair)
    near.on('data', (data) => far.write(data))
    far.on('data', (data) => near.write(data))
    for (const [one, other] of [pair, [far, near]]) {
      one.on('error', () => other.destroy())
      one.on('close', () => {
        other.destroy()
        pairs.delete(pair)
      })
    }
    if (isPaused) pair.forEach((socket) => socket.pause())
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = new URL(databaseUrl)
  url.hostname = '127.0.0.1'
  url.port = String((server.address() as AddressInfo).port)
  return {
    url: url.toString(),
    pause() {
      isPaused = true
      for (const pair of pairs) pair.forEach((socket) => socket.pause())
    },
    resume() {
      isPaused = false
      for (const pair of pairs) pair.forEach((socket) => socket.resume())
    },
    close() {
      for (const pair of pairs) pair.forEach((socket) => socket.destroy())
      server.close()
    },
  }
}
