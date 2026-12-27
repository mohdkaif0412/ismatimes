/**
 * The words of one sample story. "## " starts a heading and "- " a list line, the rest are paragraphs.
 * Everything is invented, and the first line says so.
 */
export type SampleText = { headline: string; summary: string; text: string }
export type SampleTexts = Record<string, SampleText>
