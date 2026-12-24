/** [cost, [pinyin, meaning], [another reading, meaning]…]; cost = -ln(frequency). */
export type GlossaryEntry = [number, ...[string, string][]]
export type Glossary = Record<string, GlossaryEntry>
export interface Piece { text: string; word: boolean; name?: boolean }
export function segment(text: string, words: Glossary, names?: string[]): Piece[]
export function lookup(words: Glossary, term: string): GlossaryEntry | undefined
