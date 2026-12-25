import type { MedalId, MedalState } from '../progress/medals.mjs'
import { characterArt } from './CharacterAvatar'
import type { Mood } from './CharacterAvatar'

// Who is on each medal, and its ring, ribbon and background.
const AMBER = ['#F2B45A', '#D8463F', '#FBE6BF']
const TEAL = ['#2C6E72', '#1F5357', '#CFE3E2']
const PLUM = ['#8E5A86', '#5B3054', '#EBDDE9']
const GREY = ['#DCD7E2', '#CFC9D7', '#EFECF3']
const FACE: Record<MedalId, { who: string; mood: Mood; colors: string[] }> = {
  episodes: { who: 'tiantian', mood: 'laughing', colors: AMBER },
  speaking: { who: 'akai', mood: 'talking', colors: TEAL },
  collector: { who: 'xiaoqi', mood: 'smug', colors: PLUM },
  streak: { who: 'liuayi', mood: 'laughing', colors: AMBER },
  shows: { who: 'jiajia', mood: 'shocked', colors: TEAL },
  graduate: { who: 'dafei', mood: 'smug', colors: PLUM },
}

/** Grey until earned. From the second step on, stars show how far it got. */
export function Medal({ medal }: { medal: MedalState }) {
  const { who, mood, colors } = FACE[medal.id]
  const [ring, ribbon, back] = medal.tier ? colors : GREY
  const stars = medal.tier > 1 ? medal.tier : 0
  return (
    <li className={medal.tier ? 'medal' : 'medal locked'}>
      <svg viewBox="-3 -3 106 116" aria-hidden="true">
        <clipPath id={`medal-${medal.id}`}><path d="M10 0H90V50A40 40 0 0 1 10 50Z" /></clipPath>
        <path d="M22 78L14 111L31 104L42 112L48 84ZM78 78L86 111L69 104L58 112L52 84Z" fill={ribbon} />
        <circle cx="50" cy="50" r="49" fill={ring} />
        <circle cx="50" cy="50" r="42" fill={back} />
        <image className="medal-face" href={characterArt(who, mood)} x="4" y="1" width="92" height="92" clipPath={`url(#medal-${medal.id})`} />
        {Array.from({ length: stars }, (_, i) => (
          <path key={i} transform={`translate(${50 + (i - (stars - 1) / 2) * 20} 94)`} fill="#FFFFFF" stroke={ribbon} strokeWidth="2.5" paintOrder="stroke"
            d="M0 -9L2.6 -3.4L8.6 -2.8L4.1 1.3L5.4 7.3L0 4.2L-5.4 7.3L-4.1 1.3L-8.6 -2.8L-2.6 -3.4Z" />
        ))}
      </svg>
      <b>{medal.title}</b>
      <span>{medal.note}</span>
      {medal.target !== null && <>
        <span className="progress" aria-hidden="true"><span style={{ width: `${(medal.value / medal.target) * 100}%` }} /></span>
        <small>{medal.value} / {medal.target}</small>
      </>}
    </li>
  )
}
