import { expect, it } from 'vitest'

import { spoken } from '@/lib/spoken'

it.each([
  ['उन्होंने कहा, “यह सच है।” फिर वे गए।', ['उन्होंने कहा, यह सच है', 'फिर वे गए']],
  ['डॉ. सिंह और मो. फिरदौस आए।', ['डॉक्टर सिंह और मोहम्मद फिरदौस आए']],
  ['एस. पी. सिंह गया में थे. वे लौटे.', ['एस पी सिंह गया में थे', 'वे लौटे']],
  ['वजन 10.5 किलो, रात 10:37 बजे।', ['वजन 10.5 किलो, रात 10 37 बजे']],
  ['₹1,50,000 और ₹5 करोड़ रुपये, यानी 50%', ['150000 रुपये और 5 करोड़ रुपये, यानी 50 प्रतिशत']],
  ['गया: नई सड़क (बिहार) – काम शुरू...', ['गया, नई सड़क, बिहार, काम शुरू']],
  ['किसान-मजदूर • 2025-26 📸 क्या हुआ?', ['किसान मजदूर 2025 26 क्या हुआ?']],
  ['।', []],
  ['’ । . : ***', []],
])('reads %s without its signs', (text, pieces) => {
  expect(spoken(text, 'hi')).toEqual(pieces)
})

it('reads English like a person', () => {
  expect(spoken('Dr. J.D. Khan didn’t stop. "Rs. 500," he said: go!', 'en')).toEqual([
    'Doctor J D Khan didn’t stop',
    '500 rupees, he said, go!',
  ])
})

it('cuts a long sentence at a comma, and loses no word', () => {
  const part = 'गाँव के लोग सुबह से सड़क पर काम कर रहे थे'
  const pieces = spoken(`${Array(12).fill(part).join(', ')}।`, 'hi')
  expect(pieces.length).toBeGreaterThan(1)
  for (const piece of pieces) {
    expect(piece.length).toBeLessThanOrEqual(220)
    expect(piece.endsWith('थे')).toBe(true)
  }
  expect(pieces.join(', ')).toBe(Array(12).fill(part).join(', '))
  const words = Array.from({ length: 90 }, (_, index) => `शब्द${index}`).join(' ')
  expect(spoken(words, 'hi').join(' ')).toBe(words)
})
