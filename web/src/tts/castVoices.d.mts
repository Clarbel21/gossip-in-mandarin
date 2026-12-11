export type Gender = 'female' | 'male'

export interface CastVoicePick {
  index: number
  pitch: number
  gender: Gender | null
  match: 'exact' | 'gender' | 'shared' | 'unknown' | 'cross'
}

export function neuralVoiceGender(voice: string | undefined | null): Gender | null
export function neuralVoiceKey(voice: string | undefined | null): string | null
export function browserVoiceGender(name: string | undefined | null): Gender | null
export function castGender(member: { voice?: string; gender?: string } | undefined | null): Gender | null
export function castVoices(
  cast: { id: string; voice?: string; gender?: string }[],
  pool: { name: string }[],
): Record<string, CastVoicePick | null>
