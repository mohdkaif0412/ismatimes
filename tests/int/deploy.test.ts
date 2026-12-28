import { spawnSync } from 'node:child_process'
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

/**
 * Runs the real scripts with a pretend "docker" and "git". An image is a file that holds what was
 * built; the file "online" holds what is running.
 */
const DOCKER = `#!/bin/sh
echo "$RELEASE: $*" >>"$FAKE/calls"
case "$*" in
  "compose build"*) [ ! -f "$FAKE/build-fails" ] || exit 1; cat "$FAKE/code" >"$FAKE/images/$RELEASE" ;;
  "compose run"*migrate) [ ! -f "$FAKE/migrate-fails" ] || exit 1 ;;
  "compose up"*" web")
    [ -f "$FAKE/images/$RELEASE" ] || exit 1
    cp "$FAKE/images/$RELEASE" "$FAKE/online"
    ! grep -q bad "$FAKE/online" ;;
  *"-d ismatimes -q"*) cat >"$FAKE/users" ;;
  *"ls -1 /backups/db"*) printf '%s\\n' /backups/db/hourly/2026-12-28-0900.dump /backups/db/nightly/2026-12-27-2100.dump ;;
  *"select count"*) echo 5 ;;
  "images "*) ls "$FAKE/images" ;;
  "image inspect "*) [ -f "$FAKE/images/\${3#*:}" ] ;;
  "tag "*) cp "$FAKE/images/\${2#*:}" "$FAKE/images/\${3#*:}" ;;
  "rmi "*) rm "$FAKE/images/\${2#*:}" ;;
esac
`
const GIT = `#!/bin/sh
[ "$1" != rev-parse ] || cat "$FAKE/commit"
`
let folder: string
let fake: string
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'deploy-'))
  fake = path.join(folder, 'fake')
  mkdirSync(path.join(fake, 'images'), { recursive: true })
  mkdirSync(path.join(fake, 'bin'))
  for (const [name, text] of Object.entries({ docker: DOCKER, git: GIT })) {
    writeFileSync(path.join(fake, 'bin', name), text)
    chmodSync(path.join(fake, 'bin', name), 0o755)
  }
  for (const name of ['update.sh', 'rollback.sh', 'restore.sh', 'users.sh', 'users.sql']) {
    cpSync(path.join('deploy', name), path.join(folder, name))
  }
  const names = ['OWNER', 'WEB', 'BACKUP']
  writeFileSync(
    path.join(folder, '.env'),
    names.map((name) => `DB_${name}_PASSWORD=only${name}for0test\n`).join(''),
  )
})
afterEach(() => rmSync(folder, { recursive: true }))

const run = (script: string, ...words: string[]) => {
  const { status, stdout } = spawnSync('sh', [path.join(folder, script), ...words], {
    input: 'yes\n',
    env: { PATH: `${fake}/bin:/usr/bin:/bin`, FAKE: fake, NODE_ENV: 'test' },
    encoding: 'utf8',
  })
  return { status, says: stdout }
}
const update = (commit: string, code: string) => {
  writeFileSync(path.join(fake, 'commit'), `${commit}\n`)
  writeFileSync(path.join(fake, 'code'), code)
  return run('update.sh')
}
const break_ = (what: string) => writeFileSync(path.join(fake, what), '')
const read = (file: string) =>
  existsSync(file) ? readFileSync(file, 'utf8').trim().replace('RELEASE=', '') : null
const state = () => ({
  online: read(path.join(fake, 'online')),
  release: read(path.join(folder, '.release')),
  before: read(path.join(folder, '.release-before')),
})
const images = () => readdirSync(path.join(fake, 'images')).sort()

it('good, good, bad, bad: the last good version is online, and going back is right', () => {
  expect(update('v0', 'good 0')).toMatchObject({ status: 0 })
  expect(state()).toEqual({ online: 'good 0', release: 'v0', before: null })
  expect(update('v1', 'good 1')).toMatchObject({ status: 0 })
  expect(state()).toEqual({ online: 'good 1', release: 'v1', before: 'v0' })

  for (const version of ['v2', 'v3']) {
    const { status, says } = update(version, `bad ${version}`)
    expect(status).not.toBe(0)
    expect(says).toContain(`Version ${version} does not work`)
    expect(says).toContain('THE UPDATE FAILED. The last good version v1 is online again')
    expect(says).not.toContain(`${version} is online`)
    expect(state()).toEqual({ online: 'good 1', release: 'v1', before: 'v0' })
    expect(images()).toEqual(expect.arrayContaining(['v0', 'v1']))
  }
  const back = run('rollback.sh')
  expect(back).toMatchObject({ status: 0 })
  expect(back.says).toContain('Version v0 is online again and healthy')
  expect(state()).toEqual({ online: 'good 0', release: 'v0', before: 'v0' })
  expect(run('rollback.sh').status).toBe(1)

  // The next good version cleans up everything that is not needed.
  expect(update('v4', 'good 4').status).toBe(0)
  expect(state()).toEqual({ online: 'good 4', release: 'v4', before: 'v0' })
  expect(images()).toEqual(['v0', 'v4'])
})

it('good, bad, bad with one good version only: nothing broken can be put online', () => {
  update('v1', 'good 1')
  update('v2', 'bad 2')
  update('v3', 'bad 3')
  const { status, says } = run('rollback.sh')
  expect(status).toBe(1)
  expect(says).toContain('There is no earlier version')
  expect(state()).toEqual({ online: 'good 1', release: 'v1', before: null })
})

it('a first start that fails is an error and leaves no wrong notes', () => {
  const { status, says } = update('v1', 'bad 1')
  expect(status).not.toBe(0)
  expect(says).toContain('THE FIRST START FAILED')
  expect(state()).toMatchObject({ release: null, before: null })
  expect(run('rollback.sh').status).toBe(1)
  expect(update('v2', 'good 2').status).toBe(0)
  expect(state()).toEqual({ online: 'good 2', release: 'v2', before: null })
})

it.each(['build-fails', 'migrate-fails'])('%s: the present version is not touched', (what) => {
  update('v1', 'good 1')
  break_(what)
  const { status, says } = update('v2', 'good 2')
  expect(status).not.toBe(0)
  expect(says).toContain('before anything was switched. Version v1 is still online')
  expect(state()).toEqual({ online: 'good 1', release: 'v1', before: null })
})

it('the same version built again, but broken by a setting: the working image comes back', () => {
  update('v0', 'good 0')
  update('v1', 'good 1')
  expect(update('v1', 'bad setting').status).not.toBe(0)
  expect(state()).toEqual({ online: 'good 1', release: 'v1', before: 'v0' })
  expect(read(path.join(fake, 'images/v1'))).toBe('good 1')
  expect(update('v1', 'good again').status).toBe(0)
  expect(state()).toEqual({ online: 'good again', release: 'v1', before: 'v0' })
  expect(images()).toEqual(['v0', 'v1'])
})

it('says so when not even the last good version starts', () => {
  update('v0', 'good 0')
  update('v1', 'good 1')
  writeFileSync(path.join(fake, 'images/v1'), 'bad disk')
  const { status, says } = update('v2', 'bad 2')
  expect(status).not.toBe(0)
  expect(says).toContain('VERSION v1 DOES NOT WORK EITHER')
  writeFileSync(path.join(fake, 'images/v1'), 'good 1')
  writeFileSync(path.join(fake, 'images/v0'), 'bad disk')
  const back = run('rollback.sh')
  expect(back.status).toBe(1)
  expect(back.says).toContain('GOING BACK FAILED. Version v1 is online and healthy')
  expect(state()).toEqual({ online: 'good 1', release: 'v1', before: 'v0' })
})

it('only the owner changes tables, and the master account is closed at the end', () => {
  expect(update('v1', 'good 1').status).toBe(0)
  const calls = readFileSync(path.join(fake, 'calls'), 'utf8').split('\n')
  const at = (text: string) => calls.findIndex((call) => call.includes(text))
  expect(readFileSync(path.join(fake, 'users'), 'utf8')).toContain(
    "set isma.web = 'onlyWEBfor0test'",
  )
  expect(at('run --rm --no-deps migrate node_modules/.bin/payload migrate')).toBeGreaterThan(
    at('-d ismatimes -q'),
  )
  expect(at('run --rm --no-deps migrate node_modules/.bin/payload run src/seed.ts')).toBeGreaterThan(0) // prettier-ignore
  expect(at('--no-deps web')).toBe(-1)
  expect(at('alter role ismatimes password null')).toBeGreaterThan(at('--no-build web'))
})

it('a password that is missing or has strange signs stops the update before anything happens', () => {
  update('v1', 'good 1')
  writeFileSync(path.join(folder, '.env'), "DB_OWNER_PASSWORD=a'b\n")
  expect(update('v2', 'good 2').status).not.toBe(0)
  expect(state()).toEqual({ online: 'good 1', release: 'v1', before: null })
})

it('during an update visitors wait, and no form is sent twice', () => {
  const rules = readFileSync('deploy/caddy/Caddyfile', 'utf8')
  expect(rules).toMatch(/^\s+lb_try_duration 30s$/m)
  // Without it the text of a waiting form is lost at the second try.
  expect(rules).toMatch(/^\s+request_buffers 1MB$/m)
  // An old connection could break after the form was sent. A new one either opens or does not.
  expect(rules).toMatch(/^\s+keepalive off$/m)
  // This line would allow sending a form again after it arrived.
  expect(rules).not.toContain('lb_retry_match')
})

describe('restore.sh', () => {
  const calls = () => readFileSync(path.join(fake, 'calls'), 'utf8').split('\n')
  it('takes the newest file by itself, and brings it up to date before anything is switched', () => {
    update('v1', 'good 1')
    writeFileSync(path.join(fake, 'calls'), '')
    const { status, says } = run('restore.sh', 'live', '2026-12')
    expect(says).toContain('Loading 2026-12-28-0900.dump')
    expect(says).toContain('Done. The website shows the backup')
    expect(status).toBe(0)
    const at = (text: string) => calls().findIndex((call) => call.includes(text))
    const order = ['pg_restore', '-d ismatimes_restore -q -v', 'payload migrate', 'stop web', 'rename to ismatimes_before', 'ismatimes_restore rename to ismatimes', '--no-build web'] // prettier-ignore
    expect(order.map(at)).toEqual(order.map(at).sort((a, b) => a - b))
    expect(at('pg_restore')).toBeGreaterThan(0)
    // Always the version that is online, never one without a name.
    expect(calls().filter((call) => call && !call.startsWith('v1: '))).toEqual([])
  })
  it('a test changes nothing on the website', () => {
    update('v1', 'good 1')
    writeFileSync(path.join(fake, 'calls'), '')
    expect(run('restore.sh', 'test').says).toContain('RESTORE TEST OK')
    expect(calls().join()).not.toMatch(/stop web|rename/)
  })
  it('asks which backup, and wants an installed website first', () => {
    expect(run('restore.sh', 'test').says).toContain('First run ./update.sh')
    update('v1', 'good 1')
    expect(run('restore.sh', 'live')).toMatchObject({ status: 1 })
    expect(run('restore.sh', 'test', 'other.dump').says).toContain('No such backup')
  })
})

describe('each container gets only what it needs', () => {
  const file = readFileSync('deploy/docker-compose.yml', 'utf8')
  const partOf = (name: string) =>
    file.split(new RegExp(`^  ${name}:$`, 'm'))[1].split(/^ {0,2}\w+:$/m)[0]
  const settingsOf = (name: string) =>
    [...partOf(name).matchAll(/^ {6}([A-Z][A-Z0-9_]+):/gm)].map(([, setting]) => setting).sort()

  it('nobody gets the whole file with all secrets', () => {
    expect(file).not.toContain('env_file')
  })
  it('the website gets every setting it knows, by name', () => {
    const known = [...readFileSync('src/env.ts', 'utf8').matchAll(/^ {4}([A-Z][A-Z0-9_]+):/gm)]
      .map(([, setting]) => setting)
      // Photos on the server itself: only without cloud storage.
      .filter((setting) => setting !== 'UPLOAD_DIR')
    expect(known.length).toBeGreaterThan(15)
    expect(settingsOf('web')).toEqual(known.sort())
    expect(partOf('web')).not.toMatch(/DB_(OWNER|BACKUP)_PASSWORD/)
  })
  it('the others get no secret of the website', () => {
    for (const name of ['db', 'migrate', 'caddy', 'backup']) {
      expect(partOf(name), name).not.toMatch(/\$\{(PAYLOAD_SECRET|SMTP|CLOUDFLARE|INDEXNOW|DB_WEB)/)
    }
    expect(partOf('backup')).not.toMatch(/DB_OWNER/)
    for (const name of ['db', 'web', 'migrate', 'caddy']) expect(partOf(name)).not.toContain('BACKUP_S3') // prettier-ignore
    expect(partOf('migrate')).not.toMatch(/\$\{S3/)
  })
})
