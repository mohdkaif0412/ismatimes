import { spawnSync } from 'node:child_process'
import { expect, it } from 'vitest'

it.each(['production', 'staging', ''])(
  'break-things refuses to run when APP_ENV is "%s"',
  (name) => {
    // An empty PATH: even a mistake here could not reach Docker.
    const { status, stderr, stdout } = spawnSync(process.execPath, ['scripts/break-things.ts'], {
      env: { APP_ENV: name, PATH: '' } as never,
      encoding: 'utf8',
    })
    expect(status).toBe(1)
    expect(stderr).toContain('It runs only where APP_ENV is development.')
    expect(stdout).toBe('')
  },
)
