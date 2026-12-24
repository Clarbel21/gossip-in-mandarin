export interface Recording { file: string; hash: string; seconds: number; cues: number[] }
export function scriptHash(lines: { speaker: string; text: string }[]): string
export function textHash(text: string): string
export function lineAt(cues: number[], time: number): number
export function lineEnd(recording: Recording, i: number): number
