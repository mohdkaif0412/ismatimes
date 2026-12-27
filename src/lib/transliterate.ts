const VOWELS: Record<string, string> = {
  अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऋ: 'ri', ए: 'e', ऐ: 'ai', ऑ: 'o', ओ: 'o', औ: 'au',
  ऍ: 'e', ऎ: 'e', ऒ: 'o',
} // prettier-ignore
const SIGNS: Record<string, string> = {
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ॉ': 'o',
  'ो': 'o', 'ौ': 'au', 'ॅ': 'e', 'ॆ': 'e', 'ॊ': 'o',
} // prettier-ignore
const CONSONANTS: Record<string, string> = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', ळ: 'l', व: 'v',
  श: 'sh', ष: 'sh', स: 's', ह: 'h',
} // prettier-ignore
const WITH_NUKTA: Record<string, string> = {
  क: 'q', ख: 'kh', ग: 'g', ज: 'z', झ: 'zh', ड: 'r', ढ: 'rh', फ: 'f', य: 'y', र: 'r', न: 'n', ळ: 'l',
} // prettier-ignore

const NUKTA = '\u093C'
const VIRAMA = '\u094D'

/** "implied" is the unwritten "a" after a Hindi consonant, which is often silent. */
type Sound = { consonant: string; vowel: string; implied: boolean; nasal: string }

function word(letters: string): string {
  const sounds: Sound[] = []
  const chars = [...letters]
  for (let i = 0; i < chars.length; i++) {
    const char = chars[i]
    const last = sounds.at(-1)
    if (CONSONANTS[char]) {
      let consonant = CONSONANTS[char]
      if (chars[i + 1] === NUKTA) {
        consonant = WITH_NUKTA[char] ?? consonant
        i++
      }
      sounds.push({ consonant, vowel: 'a', implied: true, nasal: '' })
    } else if (VOWELS[char]) {
      sounds.push({ consonant: '', vowel: VOWELS[char], implied: false, nasal: '' })
    } else if (last && SIGNS[char]) {
      last.vowel = SIGNS[char]
      last.implied = false
    } else if (last && char === VIRAMA) {
      last.vowel = ''
      last.implied = false
    } else if (last && (char === 'ं' || char === 'ँ')) {
      last.nasal = 'n'
      last.implied = false
    } else if (last && char === 'ः') {
      last.nasal = 'h'
      last.implied = false
    }
  }

  // Drop the silent "a": at the end of a word, and between two spoken syllables (sar-a-kar).
  for (let i = sounds.length - 1; i > 0; i--) {
    const next = sounds[i + 1]
    const isSilent = !next || (next.consonant !== '' && next.vowel !== '')
    if (sounds[i].implied && sounds[i - 1].vowel !== '' && isSilent) sounds[i].vowel = ''
  }

  return sounds
    .map(({ consonant, vowel, nasal }, i) => {
      const next = sounds[i + 1]?.consonant ?? ''
      return consonant + vowel + (nasal === 'n' && /^[pbm]/.test(next) ? 'm' : nasal)
    })
    .join('')
}

/** Writes Hindi in Roman letters: "बिहार चुनाव" becomes "bihar chunav". Other text is unchanged. */
export function transliterate(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966))
    .replace(/[\u0900-\u0963\u0970-\u097F]+/g, word)
}
