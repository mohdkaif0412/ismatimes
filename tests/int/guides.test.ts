import { describe, expect, it } from 'vitest'

import { ROLES } from '@/access/roles'
import { cardPosition, guidesFor } from '@/admin/guides'
import { isHindi } from '@/admin/words'

const names = (role: string) => guidesFor({ role }).map(({ id }) => id)
const steps = (role: string, id: string) =>
  guidesFor({ role })
    .find((guide) => guide.id === id)!
    .steps.map(({ show }) => show)

describe('onboarding guides', () => {
  it('shows each role its own work', () => {
    expect(names('reporter')).toEqual(['tour', 'write', 'photo', 'returned'])
    expect(names('sub_editor')).toEqual([
      'tour',
      'write',
      'photo',
      'returned',
      'review',
      'pib',
      'free-news',
    ])
    expect(names('editor')).toEqual([
      'tour', 'write', 'photo', 'review', 'publish', 'pib', 'free-news', 'homepage', 'breaking', 'readers',
    ]) // prettier-ignore
    expect(names('admin')).toEqual([...names('editor'), 'team', 'ads'])
    expect(guidesFor(null)).toEqual([])
    expect(guidesFor({ role: 'admin', disabled: true })).toEqual([])
  })

  it('ends with sending for reporters and with publishing for editors', () => {
    expect(steps('reporter', 'write').at(-1)).toBe('.workflow-submit')
    expect(steps('sub_editor', 'write').at(-1)).toBe('.workflow-submit')
    expect(steps('editor', 'write').at(-1)).toBe('#action-save')
  })

  it('has every text in both languages, and starts every guide on a page', () => {
    for (const { title, about, steps: all } of ROLES.flatMap((role) => guidesFor({ role }))) {
      expect(all[0].place).toBeTruthy()
      for (const [hindi, english] of [title, about, ...all.flatMap((s) => [s.title, s.text])]) {
        expect(isHindi(hindi), hindi).toBe(true)
        expect(isHindi(english), english).toBe(false)
      }
    }
  })

  it('puts the card beside the lit part, and always on the screen', () => {
    const card = { width: 360, height: 200 }
    const view = { width: 1440, height: 900 }
    const at = (top: number, left: number, width: number, height: number) =>
      cardPosition({ top, left, width, height }, card, view)
    expect(cardPosition(null, card, view)).toEqual({ top: 350, left: 540 })
    expect(at(100, 300, 400, 50)).toEqual({ top: 164, left: 300 })
    expect(at(800, 1300, 100, 50)).toEqual({ top: 586, left: 1068 })
    expect(at(20, 0, 260, 860)).toEqual({ top: 20, left: 274 })
    expect(at(20, 1100, 300, 860)).toEqual({ top: 20, left: 726 })
    expect(at(0, 0, 1440, 900)).toEqual({ top: 688, left: 1068 })
  })
})
