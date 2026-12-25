export function speakable(text: string): string
export function sentences(text: string): string[]
export function syllables(text: string): number
export function tokenizer(pieces: (string | 0)[], byte0: number): (text: string) => number[]
