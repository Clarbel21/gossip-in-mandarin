import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

// Character portraits (docs/design/characters.md): Clarine's own style, six
// moods each, transparent, at web/src/assets/characters/<id>/<mood>.webp.
// Vite finds them at build time; a missing mood falls back to neutral, a
// missing character to its initial.
const ART = import.meta.glob('../assets/characters/*/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const SCENES = import.meta.glob('../assets/scenes/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

export type Mood = 'neutral' | 'talking' | 'laughing' | 'annoyed' | 'shocked' | 'smug'
const MOODS: Mood[] = ['neutral', 'talking', 'laughing', 'annoyed', 'shocked', 'smug']

const artFor = (id: string, mood: Mood): string | undefined =>
  ART[`../assets/characters/${id}/${mood}.webp`] ?? ART[`../assets/characters/${id}/neutral.webp`]

interface Look {
  female: boolean // must match the voice (test/castVoices.test.js)
  color: string   // name colour, taken from their clothes; readable on white
}

// One entry per character id used in content/series/*.json.
export const LOOKS: Record<string, Look> = {
  // 302宿舍群 (uni-01)
  laowang: { female: false, color: '#36436B' },
  tingting: { female: true, color: '#8A6428' },
  akai: { female: false, color: '#A8322C' },
  // 合租日记 (flat-01)
  dayu: { female: true, color: '#BF3A32' },
  aqing: { female: true, color: '#35639E' },
  xiaozhou: { female: false, color: '#8C5F0A' },
  // 办公室那些事 (office-01)
  xiaolin: { female: true, color: '#BC4640' },
  ajie: { female: false, color: '#55565E' },
  zhoujie: { female: true, color: '#8A5B2C' },
  // 相亲相爱一家人 (family-01)
  jiajia: { female: true, color: '#B04A17' },
  haohao: { female: false, color: '#36497A' },
  sanyi: { female: true, color: '#8E2A33' },
  // 楼里楼外 (neighbors-01)
  laochen: { female: false, color: '#5F5B2B' },
  liuayi: { female: true, color: '#87456A' },
  xiaotang: { female: true, color: '#8C5F0A' },
  // 热搜预定 (fans-01)
  tiantian: { female: true, color: '#B2446A' },
  leige: { female: false, color: '#3B3842' },
  xiaoyu: { female: true, color: '#35639E' },
  // 心动观察室 (dating-01)
  susu: { female: true, color: '#8C5F0A' },
  acheng: { female: false, color: '#24605A' },
  xiaoya: { female: true, color: '#6F549C' },
  // 片场风云 (set-01)
  xiaoqi: { female: true, color: '#6A4FA0' },
  dafei: { female: false, color: '#9C4560' },
  laozhao: { female: false, color: '#4E4C55' },
}

/** The character's name colour (docs/design/README.md). */
export const characterColor = (id: string): string => LOOKS[id]?.color ?? '#1F1A2E'

interface AvatarProps {
  id: string
  name?: string
  mood?: Mood
  size?: number
}

/** Small round portrait, for lists and chat bubbles. */
export function CharacterAvatar({ id, name, mood = 'neutral', size = 56 }: AvatarProps) {
  const art = artFor(id, mood)
  const label = name ?? id
  const style = { width: size, height: size }
  return art
    ? <span className="avatar" style={style}><img src={art} alt={label} /></span>
    : <span className="avatar avatar-initial" style={{ ...style, fontSize: size * 0.4 }} role="img" aria-label={label}>{label.slice(0, 1)}</span>
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

// A talking face: open and close the mouth at an uneven, speech-like pace, and
// flash the line's own expression at the start and every couple of seconds.
const BEATS: [Mood | 'tone', number][] = [
  ['tone', 520], ['talking', 170], ['neutral', 110], ['talking', 210], ['neutral', 90], ['talking', 140], ['neutral', 160],
  ['talking', 230], ['neutral', 100], ['talking', 160], ['neutral', 220], ['talking', 190], ['neutral', 100], ['talking', 150],
]

function useTalkingMood(tone: Mood, talking: boolean): Mood {
  const [beat, setBeat] = useState(0)
  useEffect(() => {
    setBeat(0)
    if (!talking || reducedMotion()) return
    let i = 0
    let timer = setTimeout(function next() {
      i = (i + 1) % BEATS.length
      setBeat(i)
      timer = setTimeout(next, BEATS[i][1])
    }, BEATS[0][1])
    return () => clearTimeout(timer)
  }, [talking, tone])
  if (!talking) return tone
  const now = BEATS[beat][0]
  return now === 'tone' ? tone : now
}

interface BustProps extends Omit<AvatarProps, 'size'> {
  talking?: boolean
  still?: boolean // a poster: only ever shows this one mood
  className?: string
}

/** Head and shoulders with no frame. `talking` moves the mouth. */
export function CharacterBust({ id, name, mood = 'neutral', talking = false, still = false, className = '' }: BustProps) {
  const now = useTalkingMood(mood, talking)
  // All moods are stacked and toggled, so a swap never flashes while an image loads.
  const moods: Mood[] = still ? [mood] : MOODS
  if (!artFor(id, 'neutral')) return <CharacterAvatar id={id} name={name} size={120} />
  return (
    <span className={`bust${talking ? ' talking' : ''} ${className}`} role="img" aria-label={name ?? id}>
      {moods.map((m) => <img key={m} src={artFor(id, m)} alt="" className={m === now ? 'on' : ''} />)}
    </span>
  )
}

export interface SceneActor { id: string; name?: string; mood?: Mood }

interface SceneProps {
  seriesId: string
  cast: SceneActor[]      // up to three; the first stands in the middle
  speaker?: string        // steps forward, the others drop back
  talking?: boolean
  still?: boolean
  className?: string
  children?: ReactNode
}

/** The cast in their show's place. Everyone keeps their spot; whoever speaks steps forward. */
export function Scene({ seriesId, cast, speaker, talking = false, still = false, className = '', children }: SceneProps) {
  const place = SCENES[`../assets/scenes/${seriesId}.webp`]
  const spots = cast.length === 2 ? ['left', 'right'] : ['middle', 'left', 'right']
  const lead = spots[cast.findIndex((c) => c.id === speaker)]
  return (
    <div className={`scene ${className}`} style={place ? { backgroundImage: `url(${place})` } : undefined}>
      <div className={`scene-cast n${Math.min(cast.length, 3)}${lead ? ` lead-${lead}` : ''}`}>
        {cast.slice(0, 3).map((c, i) => (
          <CharacterBust key={c.id} id={c.id} name={c.name} mood={c.mood} still={still} talking={talking && speaker === c.id}
            className={`${spots[i]}${speaker ? (speaker === c.id ? ' front' : ' back') : ''}`} />
        ))}
      </div>
      {children}
    </div>
  )
}
