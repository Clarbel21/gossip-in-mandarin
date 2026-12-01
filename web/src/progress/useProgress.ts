import { useEffect, useMemo, useState } from 'react'
import { EPISODES } from '../content'
import type { LearnerState } from '../types'
import curriculum from '../../../data/curriculum/spoken.json'
import { createProgressModel, fetchProgress } from './model.mjs'
import type { ProgressReport } from './model.mjs'

const scoreLocally = createProgressModel(EPISODES, curriculum)
const day = () => new Date().toISOString().slice(0, 10)

export function useProgress(learner: LearnerState) {
  const [today, setToday] = useState(day)
  const [remote, setRemote] = useState<{ learner: LearnerState; today: string; report: ProgressReport }>()
  const local = useMemo(() => scoreLocally(learner, today), [learner, today])

  useEffect(() => {
    const updateDay = () => setToday(day())
    const timer = window.setInterval(updateDay, 60_000)
    window.addEventListener('focus', updateDay)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', updateDay)
    }
  }, [])

  useEffect(() => {
    if (import.meta.env.VITE_STATIC === '1') return
    const controller = new AbortController()
    void fetchProgress(learner, today, controller.signal).then((report) => {
      if (report && !controller.signal.aborted) setRemote({ learner, today, report })
    })
    return () => controller.abort()
  }, [learner, today])

  const report = remote?.learner === learner && remote.today === today ? remote.report : local.report
  return { ...local, report }
}
