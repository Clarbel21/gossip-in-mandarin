import { useState } from 'react'
import { SERIES } from '../content'
import { CharacterAvatar, CharacterBust, isFemale, MOODS, Scene } from '../components/CharacterAvatar'
import type { Mood } from '../components/CharacterAvatar'
import { CloseIcon } from '../components/Icons'

const MOOD_NAMES: Record<Mood, string> = { neutral: '平静', smug: '得意', laughing: '大笑', talking: '说话', shocked: '震惊', annoyed: '生气' }
const PEOPLE = SERIES.flatMap((s) => s.cast.map((c) => ({ id: c.id, name: c.name, show: s.id })))
  .sort((a, b) => Number(isFemale(b.id)) - Number(isFemale(a.id)))

interface Props {
  current: { id: string; mood: Mood }
  onPick(next: { id: string; mood: Mood }): void
  onClose(): void
}

export function AvatarPicker({ current, onPick, onClose }: Props) {
  const [id, setId] = useState(current.id)
  const [mood, setMood] = useState(current.mood)
  const show = PEOPLE.find((p) => p.id === id)?.show ?? SERIES[0].id
  return (
    <div className="screen picker">
      <Scene seriesId={show} still cast={[]} className="picker-top">
        <CharacterBust key={id} id={id} name="" mood={mood} />
        <button className="scene-btn" aria-label="关闭" onClick={onClose}><CloseIcon color="#FFFFFF" size={22} /></button>
      </Scene>
      <div className="page">
        <h2>选个表情</h2>
        <div className="picker-moods">
          {MOODS.map((m) => (
            <button key={m} aria-label={MOOD_NAMES[m]} aria-pressed={m === mood} onClick={() => setMood(m)}><CharacterAvatar id={id} name="" mood={m} /></button>
          ))}
        </div>
        <h2>选个角色</h2>
        <div className="picker-cast">
          {PEOPLE.map((p) => (
            <button key={p.id} aria-pressed={p.id === id} onClick={() => setId(p.id)}><CharacterAvatar id={p.id} name="" />{p.name}</button>
          ))}
        </div>
      </div>
      <div className="picker-save"><button className="btn main block" onClick={() => onPick({ id, mood })}>就用这个</button></div>
    </div>
  )
}
