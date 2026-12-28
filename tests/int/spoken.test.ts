import { expect, it } from 'vitest'

import { spoken } from '@/lib/spoken'

it.each([
  ['उन्होंने कहा, “यह सच है।” फिर वे गए।', ['उन्होंने कहा', 'यह सच है', 'फिर वे गए']],
  ['डॉ. सिंह और मो. फिरदौस आए।', ['डॉक्टर सिंह और मोहम्मद फिरदौस आए']],
  ['एस. पी. सिंह गया में थे. वे लौटे.', ['एस पी सिंह गया में थे', 'वे लौटे']],
  ['वजन 10.5 किलो, रात 10:37 बजे।', ['वजन 10 दशमलव 5 किलो', 'रात 10 37 बजे']],
  ['₹1,50,000 और ₹5 करोड़ रुपये, यानी 50%', ['150000 रुपये और 5 करोड़ रुपये', 'यानी 50 प्रतिशत']],
  ['$2.5 और 40°', ['2 दशमलव 5 डॉलर और 40 डिग्री']],
  ['गया: नई सड़क (बिहार) – काम शुरू...', ['गया', 'नई सड़क', 'बिहार', 'काम शुरू']],
  ['किसान-मजदूर • 2025-26 📸 क्या हुआ?', ['किसान मजदूर 2025 26 क्या हुआ']],
  ['।', []],
  ['’ । . : , ***', []],
])('gives the voice no sign of %s', (text, pieces) => {
  expect(spoken(text, 'hi')).toEqual(pieces)
})

it('reads English like a person', () => {
  expect(spoken('Dr. J.D. Khan didn’t stop. "Rs. 500," he said: go 2.5 km!', 'en')).toEqual([
    "Doctor J D Khan didn't stop",
    '500 rupees',
    'he said',
    'go 2.5 km',
  ])
})

it('cuts words without any sign before they are too long, and loses none', () => {
  const words = Array.from({ length: 90 }, (_, index) => `शब्द${index}`).join(' ')
  const pieces = spoken(words, 'hi')
  expect(pieces.length).toBeGreaterThan(1)
  for (const piece of pieces) expect(piece.length).toBeLessThanOrEqual(220)
  expect(pieces.join(' ')).toBe(words)
})
