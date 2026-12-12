// Character portraits (docs/design/characters.md).
// Real art goes in web/src/assets/characters/<id>/<mood>.png (or .webp). Vite
// finds it at build time; anything missing falls back to the SVG placeholder
// below, so adding art needs no code changes.
const ART = import.meta.glob('../assets/characters/*/*.{png,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

function artFor(id: string, mood: string): string | undefined {
  return ART[`../assets/characters/${id}/${mood}.png`] ?? ART[`../assets/characters/${id}/${mood}.webp`]
    ?? ART[`../assets/characters/${id}/neutral.png`] ?? ART[`../assets/characters/${id}/neutral.webp`]
}

export type Mood = 'neutral' | 'annoyed' | 'shocked' | 'smug'

type Hair = 'high-pony' | 'long-low' | 'bob-bangs' | 'wavy' | 'short-bob' | 'neat' | 'spiky' | 'messy' | 'undercut'
type Top = 'blazer' | 'hoodie' | 'shirt' | 'tee' | 'cardigan'

interface Look {
  female: boolean
  skin: string
  hair: Hair
  hairColor: string
  top: Top
  topColor: string
  bg: string
  glasses?: 'round' | 'thin' | 'rect'
  glassesColor?: string
  earring?: 'hoop' | 'pearl'
}

const SKIN = '#F6D2B4'
const SKIN_WARM = '#F1C7A3'

// One entry per character id used in content/series/*.json.
export const LOOKS: Record<string, Look> = {
  laowang: { female: false, skin: SKIN_WARM, hair: 'neat', hairColor: '#2D2A32', top: 'tee', topColor: '#3B5BA9', bg: '#E6F5FE' },
  tingting: { female: true, skin: SKIN, hair: 'long-low', hairColor: '#231F26', top: 'cardigan', topColor: '#F3E2BF', bg: '#FFF4D1', glasses: 'thin', glassesColor: '#C9962E' },
  akai: { female: false, skin: '#E9B98F', hair: 'spiky', hairColor: '#2D2A32', top: 'hoodie', topColor: '#A3A9B3', bg: '#FFE9E9' },
  dayu: { female: true, skin: SKIN, hair: 'high-pony', hairColor: '#231F26', top: 'blazer', topColor: '#FF6B6B', bg: '#FFE9E9', earring: 'hoop' },
  aqing: { female: true, skin: SKIN, hair: 'bob-bangs', hairColor: '#5B3A2E', top: 'shirt', topColor: '#4FB3F6', bg: '#E6F5FE', earring: 'pearl' },
  xiaozhou: { female: false, skin: SKIN_WARM, hair: 'messy', hairColor: '#2D2A32', top: 'hoodie', topColor: '#FFC93C', bg: '#FFF4D1', glasses: 'round', glassesColor: '#2D2A32' },
  xiaolin: { female: true, skin: SKIN, hair: 'wavy', hairColor: '#4A3328', top: 'shirt', topColor: '#FF8A80', bg: '#FFE9E9' },
  ajie: { female: false, skin: SKIN_WARM, hair: 'undercut', hairColor: '#2D2A32', top: 'tee', topColor: '#4A4752', bg: '#E6F5FE', glasses: 'rect', glassesColor: '#9AA0A8' },
  zhoujie: { female: true, skin: SKIN, hair: 'short-bob', hairColor: '#2D2A32', top: 'blazer', topColor: '#C49A6C', bg: '#FFF4D1', earring: 'pearl' },
  // 相亲相爱一家人 (family-01)
  jiajia: { female: true, skin: SKIN, hair: 'long-low', hairColor: '#3A2A24', top: 'tee', topColor: '#FF9F43', bg: '#FFF0E0', earring: 'hoop' },
  haohao: { female: false, skin: SKIN_WARM, hair: 'messy', hairColor: '#2D2A32', top: 'hoodie', topColor: '#3DBE6B', bg: '#E9F8EF' },
  sanyi: { female: true, skin: SKIN_WARM, hair: 'short-bob', hairColor: '#4A3F45', top: 'cardigan', topColor: '#C0504D', bg: '#FFE9E9', earring: 'pearl' },
  // 楼里楼外 (neighbors-01)
  laochen: { female: false, skin: '#E9B98F', hair: 'neat', hairColor: '#4A4752', top: 'shirt', topColor: '#6B8E5A', bg: '#FFF4D1' },
  liuayi: { female: true, skin: SKIN, hair: 'short-bob', hairColor: '#8E8A93', top: 'cardigan', topColor: '#B5739D', bg: '#F1E9FA', glasses: 'thin', glassesColor: '#8A5A00' },
  xiaotang: { female: true, skin: SKIN, hair: 'bob-bangs', hairColor: '#231F26', top: 'hoodie', topColor: '#FFC93C', bg: '#FFF8E1', glasses: 'round', glassesColor: '#2D2A32' },
  // 热搜预定 (fans-01)
  tiantian: { female: true, skin: SKIN, hair: 'high-pony', hairColor: '#5B3A2E', top: 'hoodie', topColor: '#FF8FB1', bg: '#FFE9F1' },
  leige: { female: false, skin: SKIN_WARM, hair: 'undercut', hairColor: '#2D2A32', top: 'shirt', topColor: '#2D2A32', bg: '#F1E9FA', glasses: 'rect', glassesColor: '#2D2A32' },
  xiaoyu: { female: true, skin: SKIN, hair: 'wavy', hairColor: '#231F26', top: 'blazer', topColor: '#4FB3F6', bg: '#E6F5FE' },
  // 心动观察室 (dating-01)
  susu: { female: true, skin: SKIN, hair: 'wavy', hairColor: '#6B4434', top: 'blazer', topColor: '#F3E2BF', bg: '#FFF4D1', earring: 'pearl' },
  acheng: { female: false, skin: '#E9B98F', hair: 'spiky', hairColor: '#231F26', top: 'tee', topColor: '#FF6B6B', bg: '#FFE9E9' },
  xiaoya: { female: true, skin: SKIN, hair: 'short-bob', hairColor: '#231F26', top: 'blazer', topColor: '#2D2A32', bg: '#F1E9FA', earring: 'hoop' },
  // 片场风云 (set-01)
  xiaoqi: { female: true, skin: SKIN, hair: 'long-low', hairColor: '#231F26', top: 'shirt', topColor: '#9B7BEA', bg: '#F1E9FA', glasses: 'thin', glassesColor: '#2D2A32' },
  dafei: { female: false, skin: SKIN_WARM, hair: 'spiky', hairColor: '#B5739D', top: 'blazer', topColor: '#FF8FB1', bg: '#FFE9F1', earring: 'hoop' },
  laozhao: { female: false, skin: '#E9B98F', hair: 'neat', hairColor: '#8E8A93', top: 'tee', topColor: '#4A4752', bg: '#E6F5FE' },
}

const FACE = 'M31 47 C31 33 40 27 50 27 C60 27 69 33 69 47 C69 61 61 73 50 74 C39 73 31 61 31 47 Z'

const HAIR_BACK: Partial<Record<Hair, string>> = {
  'high-pony': 'M60 25 C82 18 89 42 79 60 C80 45 74 33 62 32 Z',
  'long-low': 'M29 46 C27 24 73 24 71 46 L73 84 C67 88 61 84 61 76 L39 76 C39 84 33 88 27 84 Z',
  'bob-bangs': 'M27 52 C23 25 77 25 73 52 L74 69 C67 69 63 63 63 55 L37 55 C37 63 33 69 26 69 Z',
  wavy: 'M28 49 C24 23 76 23 72 49 C77 60 72 70 77 80 C69 83 64 77 64 69 L36 69 C36 77 31 83 23 80 C28 70 23 60 28 49 Z',
  'short-bob': 'M29 51 C26 25 74 25 71 51 L72 63 C66 62 64 57 64 52 L36 52 C36 57 34 62 28 63 Z',
}

const HAIR_FRONT: Record<Hair, string> = {
  'high-pony': 'M30 45 C28 25 42 21 50 21 C60 21 72 27 70 45 C66 33 57 29 50 29 C42 29 34 33 30 45 Z',
  'long-low': 'M30 47 C28 25 46 21 50 26 C54 21 72 25 70 47 C66 35 56 31 50 29 C44 31 34 35 30 47 Z',
  'bob-bangs': 'M30 44 C30 27 70 25 70 44 C64 39 55 41 47 36 C41 41 35 40 30 44 Z',
  wavy: 'M30 46 C30 25 70 23 70 46 C66 33 52 29 44 34 C38 36 34 40 30 46 Z',
  'short-bob': 'M30 44 C32 25 68 23 70 46 C62 33 46 31 30 44 Z',
  neat: 'M31 43 C30 25 70 23 69 43 C64 33 56 31 50 32 C44 31 36 33 31 43 Z',
  spiky: 'M31 43 L30 29 L36 33 L38 23 L44 29 L48 19 L53 28 L58 21 L60 30 L66 25 L66 35 L70 31 L69 43 C64 35 36 35 31 43 Z',
  messy: 'M30 45 C28 23 72 21 70 45 C66 37 62 41 58 35 C54 41 48 37 44 41 C40 37 34 41 30 45 Z',
  undercut: 'M33 39 C32 21 70 19 68 37 C62 31 52 33 44 31 C40 33 36 35 33 39 Z',
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 + amt))))
  const r = c(n >> 16), g = c((n >> 8) & 255), b = c(n & 255)
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}

function Eyes({ mood, female }: { mood: Mood; female: boolean }) {
  if (mood === 'smug') {
    return (
      <g stroke="#2D2A32" strokeWidth="2.2" fill="none" strokeLinecap="round">
        <path d="M39.5 51.5 Q43 48.5 46.5 51.5" />
        <path d="M53.5 51.5 Q57 48.5 60.5 51.5" />
      </g>
    )
  }
  const ry = mood === 'shocked' ? 4.8 : 4
  return (
    <g>
      {[43, 57].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy={51} rx={3.3} ry={ry} fill="#2D2A32" />
          <circle cx={x + 1.1} cy={49.4} r={1.2} fill="#FFFFFF" />
        </g>
      ))}
      {female && (
        <g stroke="#2D2A32" strokeWidth="1.5" fill="none" strokeLinecap="round">
          <path d="M38.8 48 Q43 45 47 47.4 M38.8 48 L37.3 46.8" />
          <path d="M61.2 48 Q57 45 53 47.4 M61.2 48 L62.7 46.8" />
        </g>
      )}
    </g>
  )
}

function Brows({ mood, color }: { mood: Mood; color: string }) {
  const d = {
    neutral: ['M39 43.5 Q43 41.5 47 43', 'M53 43 Q57 41.5 61 43.5'],
    annoyed: ['M38.5 41.5 L47 44.5', 'M61.5 41.5 L53 44.5'],
    shocked: ['M39 40 Q43 37 47 39', 'M53 39 Q57 37 61 40'],
    smug: ['M39 43.5 Q43 42 47 43.5', 'M53 41 Q57 38.5 61 40.5'],
  }[mood]
  return (
    <g stroke={color} strokeWidth="2.2" fill="none" strokeLinecap="round">
      <path d={d[0]} />
      <path d={d[1]} />
    </g>
  )
}

function Mouth({ mood }: { mood: Mood }) {
  if (mood === 'shocked') return <ellipse cx="50" cy="63" rx="3.6" ry="4.2" fill="#B5434A" />
  const d = {
    neutral: 'M45 61 Q50 65.5 55 61',
    annoyed: 'M45.5 63.5 Q50 60.5 54.5 63.5',
    smug: 'M45 61.5 Q51.5 64.5 56 59',
  }[mood]
  return <path d={d} stroke="#B5434A" strokeWidth="2.3" fill="none" strokeLinecap="round" />
}

function Glasses({ kind, color }: { kind: Look['glasses']; color: string }) {
  if (!kind) return null
  const sw = kind === 'thin' ? 1.3 : 2
  return (
    <g stroke={color} strokeWidth={sw} fill="none">
      {kind === 'rect' ? (
        <>
          <rect x="37" y="46" width="12" height="9" rx="2.5" />
          <rect x="51" y="46" width="12" height="9" rx="2.5" />
        </>
      ) : (
        <>
          <circle cx="43" cy="51" r="6.3" />
          <circle cx="57" cy="51" r="6.3" />
        </>
      )}
      <path d="M49 50.5 Q50 49.5 51 50.5" />
    </g>
  )
}

function Outfit({ top, color }: { top: Top; color: string }) {
  const dark = shade(color, -0.18)
  return (
    <g>
      <path d="M18 100 C20 84 35 78 50 78 C65 78 80 84 82 100 Z" fill={color} />
      {top === 'blazer' && (
        <>
          <path d="M42 79 L50 92 L58 79 Z" fill="#FFFFFF" />
          <path d="M42 79 L47 100 M58 79 L53 100" stroke={dark} strokeWidth="1.6" />
        </>
      )}
      {top === 'hoodie' && (
        <>
          <path d="M33 84 C40 77 60 77 67 84" stroke={dark} strokeWidth="3" fill="none" />
          <path d="M46 84 L45 94 M54 84 L55 94" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {top === 'shirt' && <path d="M41 79 L50 86 L59 79 L55 78 L50 82 L45 78 Z" fill="#FFFFFF" />}
      {top === 'cardigan' && (
        <>
          <path d="M44 79 L50 88 L56 79 Z" fill="#FFFFFF" />
          <path d="M50 88 V100" stroke={dark} strokeWidth="1.4" />
          <circle cx="50" cy="93" r="1.2" fill={dark} />
        </>
      )}
      {top === 'tee' && <path d="M43 79 Q50 84 57 79" stroke={dark} strokeWidth="1.8" fill="none" />}
    </g>
  )
}

function PortraitSvg({ look, mood, title }: { look: Look; mood: Mood; title: string }) {
  const back = HAIR_BACK[look.hair]
  const skinShade = shade(look.skin, -0.12)
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={title}>
      <circle cx="50" cy="50" r="50" fill={look.bg} />
      {back && <path d={back} fill={look.hairColor} />}
      <Outfit top={look.top} color={look.topColor} />
      <rect x="45" y="68" width="10" height="12" rx="3" fill={skinShade} />
      <path d={FACE} fill={look.skin} />
      <ellipse cx="31.5" cy="52" rx="2.6" ry="4" fill={look.skin} />
      <ellipse cx="68.5" cy="52" rx="2.6" ry="4" fill={look.skin} />
      {look.earring === 'hoop' && <circle cx="31" cy="59" r="2.8" fill="none" stroke="#E8A21C" strokeWidth="1.4" />}
      {look.earring === 'pearl' && <circle cx="31" cy="57.5" r="1.9" fill="#FFFFFF" stroke="#D8D3CC" strokeWidth=".6" />}
      <path d={HAIR_FRONT[look.hair]} fill={look.hairColor} />
      <Brows mood={mood} color={look.hairColor} />
      <Eyes mood={mood} female={look.female} />
      <path d="M50 55 Q48.8 58 50.6 58.4" stroke={skinShade} strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <circle cx="38.5" cy="58.5" r="3.6" fill="#FF9A9A" opacity=".45" />
      <circle cx="61.5" cy="58.5" r="3.6" fill="#FF9A9A" opacity=".45" />
      <Mouth mood={mood} />
      <Glasses kind={look.glasses} color={look.glassesColor ?? '#2D2A32'} />
    </svg>
  )
}

interface Props {
  id: string
  name?: string
  mood?: Mood
  size?: number
  dim?: boolean
  className?: string
}

export function CharacterAvatar({ id, name, mood = 'neutral', size = 56, dim = false, className = '' }: Props) {
  const art = artFor(id, mood)
  const look = LOOKS[id]
  const label = name ?? id
  const style = { width: size, height: size, opacity: dim ? 0.45 : 1 }

  if (art) return <img className={`avatar ${className}`} style={style} src={art} alt={label} />
  if (!look) {
    return (
      <span className={`avatar avatar-initial ${className}`} style={{ ...style, fontSize: size * 0.4 }} role="img" aria-label={label}>
        {label.slice(0, 1)}
      </span>
    )
  }
  return (
    <span className={`avatar ${className}`} style={style}>
      <PortraitSvg look={look} mood={mood} title={label} />
    </span>
  )
}

/** Accent colour per character (docs/design/README.md). */
export function characterColor(id: string): string {
  const look = LOOKS[id]
  if (!look) return '#4FB3F6'
  if (look.bg === '#FFE9E9') return '#FF6B6B'
  if (look.bg === '#E6F5FE') return '#4FB3F6'
  return '#FFC93C'
}
