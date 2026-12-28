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
import { afterEach, beforeEach, expect, it } from 'vitest'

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
  for (const name of ['update.sh', 'rollback.sh']) {
    cpSync(path.join('deploy', name), path.join(folder, name))
  }
  writeFileSync(path.join(folder, '.env'), '')
})
afterEach(() => rmSync(folder, { recursive: true }))

const run = (script: string) => {
  const { status, stdout } = spawnSync('sh', [path.join(folder, script)], {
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
