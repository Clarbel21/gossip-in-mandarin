import { useEffect, useState } from 'react'
import { localDay, localDayAfter } from './day.mjs'

/** Today on this device. Re-renders at midnight, and when the app comes back to
 * the front, because phones pause timers in the background. */
export function useToday(): string {
  const [today, setToday] = useState(() => localDay())
  useEffect(() => {
    const check = () => setToday(localDay())
    const midnight = new Date(`${localDayAfter(1)}T00:00:00`).getTime()
    const timer = window.setTimeout(check, midnight - Date.now() + 500)
    document.addEventListener('visibilitychange', check)
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', check) }
  }, [today])
  return today
}
