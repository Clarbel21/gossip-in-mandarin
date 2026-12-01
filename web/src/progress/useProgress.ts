import { useEffect, useState } from 'react'
import type { LearnerState } from '../types'
import { EPISODES } from '../content'
import { INDEX, TERMS } from './library'
import { buildDashboard, localProgress } from './model.mjs'
import type { ApiProgress, Dashboard } from './model.mjs'

function view(learner: LearnerState, progress: ApiProgress, today: string, source: Dashboard['source']): Dashboard {
  return {
    ...buildDashboard({ learner, progress, index: INDEX, terms: TERMS, episodes: EPISODES, today }),
    source,
  }
}

/** Dashboard data: evaluate on the server when available, otherwise locally.
 * The local result is shown immediately so a static deployment never blocks.
 */
export function useProgress(learner: LearnerState, today: string): Dashboard {
  const [data, setData] = useState<Dashboard>(() =>
    view(learner, localProgress(learner, INDEX, { today }), today, 'local'),
  )

  useEffect(() => {
    const controller = new AbortController()
    setData(view(learner, localProgress(learner, INDEX, { today }), today, 'local'))
    if (import.meta.env.VITE_STATIC === '1') return () => controller.abort()

    fetch('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state: learner, today }),
      signal: controller.signal,
    })
      .then((response) =>
        response.ok && response.headers.get('content-type')?.includes('application/json')
          ? response.json()
          : Promise.reject(new Error('progress API unavailable')),
      )
      .then((api: ApiProgress) => {
        if (!controller.signal.aborted) setData(view(learner, api, today, 'api'))
      })
      .catch(() => {
        /* Static site or offline: keep the local view. */
      })

    return () => controller.abort()
  }, [learner, today])

  return data
}
