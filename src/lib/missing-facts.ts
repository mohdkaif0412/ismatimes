/** The sign for a fact that is still missing: [NEEDS INPUT: name of the grievance officer] */
const MARKER = /\[\s*NEEDS\s*INPUT\s*[:：-]?\s*([^\]]*)(?:\]|$)/giu

/** Joins the text of each paragraph, so that a marker with a bold word in it is still found. */
export function plainLines(value: unknown): string[] {
  const node = value as {
    root?: unknown
    type?: string
    text?: string
    children?: unknown[]
  } | null
  if (!node || typeof node !== 'object') return []
  if (node.root) return plainLines(node.root)
  const children = node.children ?? []
  const isLine = ['paragraph', 'heading', 'listitem', 'quote'].includes(node.type ?? '')
  return isLine ? [wordsOf(node)] : children.flatMap(plainLines)
}

function wordsOf(value: unknown): string {
  const node = value as { type?: string; text?: string; children?: unknown[] }
  if (typeof node.text === 'string') return node.text
  if (node.type === 'linebreak') return ' '
  return (node.children ?? []).map(wordsOf).join('')
}

/** What is still missing in a text, in the words of the marker. */
export const missingFacts = (text: string): string[] =>
  [...text.matchAll(MARKER)].map(([, what]) => what.trim() || '?')
