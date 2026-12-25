import { ChevronIcon } from '../components/Icons'

export function SettingRow({ title, note, state, ok, onClick }: { title: string; note: string; state?: string; ok?: boolean; onClick(): void }) {
  return (
    <button type="button" className="set-row" onClick={onClick}>
      <span className="set-text"><b>{title}</b><span>{note}</span></span>
      {state && <span className={ok ? 'set-state ok' : 'set-state'}>{state}</span>}
      <ChevronIcon />
    </button>
  )
}
