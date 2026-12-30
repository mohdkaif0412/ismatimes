import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

import playwright from '../../playwright.config'

const script = readFileSync('scripts/check.sh', 'utf8')
const workflow = readFileSync('.github/workflows/check.yml', 'utf8')
const projects = playwright.projects!

it('GitHub runs every part of the check', () => {
  const parts = [...script.matchAll(/^ {2}([a-z]+(?:-\d)?)\)/gm)].map(([, part]) => part)
  const [, list] = workflow.match(/^ +part: \[(.+)\]$/m)!
  expect(parts.filter((part) => part !== 'all')).toEqual(list.split(', '))
})

it('the parts together run every test', () => {
  const shards = [...script.matchAll(/--shard=(\d)\/(\d)/g)].map(([, part, of]) => [+part, +of])
  expect(shards).toEqual(shards.map((_, index) => [index + 1, shards.length]))

  const run = new Set([...script.matchAll(/--project=([\w-]+)/g)].map(([, name]) => name))
  // A set also visits what is added while it is being walked through.
  for (const name of run) {
    const project = projects.find((item) => item.name === name)
    expect(project, name).toBeTruthy()
    project!.dependencies!.forEach((needed) => run.add(needed))
  }
  expect([...run].sort()).toEqual(projects.map(({ name }) => name!).sort())
  const files = readdirSync('tests/e2e').filter((file) => file.endsWith('.spec.ts'))
  expect(projects.map(({ testMatch }) => testMatch as string).sort()).toEqual(files.sort())
})
