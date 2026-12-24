import { useState } from 'react'
import type { FormEvent } from 'react'
import { AiError, listModels, testKey } from '../ai/client.mjs'
import type { AiSettings } from '../ai/keyStore.mjs'
import { cleanKey, forgetAiSettings, loadAiSettings, saveAiSettings } from '../ai/keyStore.mjs'
import { aiErrorText } from '../ai/messages'
import { PROVIDERS, providerById } from '../ai/providers.mjs'

// Website only: the learner's own AI key turns the speaking mission's canned
// partner into a live one. The key stays in this browser (web/src/ai/keyStore.mjs).
export function AiChat({ onBackToMission }: { onBackToMission?: () => void }) {
  const [saved, setSaved] = useState(loadAiSettings)
  const [providerId, setProviderId] = useState(saved?.provider ?? PROVIDERS[0].id)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const provider = providerById(providerId) ?? PROVIDERS[0]
  const MODEL_DOWN = '这个模型现在用不了，换一个试试。'

  // The key is fine but this one model isn't: keep the key, so another model can be picked.
  const isModelProblem = (e: unknown) => e instanceof AiError && e.kind === 'provider'

  function store(next: AiSettings) {
    if (!saveAiSettings(next)) { setError('这个浏览器不让保存，关掉无痕模式再试。'); return false }
    setSaved(next)
    return true
  }

  async function pickModel(model: string) {
    if (!saved) return
    const next = { ...saved, model }
    setError('')
    if (!store(next)) return
    setBusy(true)
    try {
      await testKey(next)
    } catch (e) {
      setError(isModelProblem(e) ? MODEL_DOWN : aiErrorText(e) ?? '没成功，再试一次。')
    } finally {
      setBusy(false)
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    const key = cleanKey(draft)
    if (!key) { setError('这看起来不像 API 密钥，重新复制一次。'); return }
    let settings: AiSettings = { provider: provider.id, key }
    setBusy(true)
    try {
      if (provider.modelsUrl) {
        const models = await listModels(settings)
        if (!models.length) { setError('这个账号里没有能聊天的模型。'); return }
        settings = { ...settings, model: models[0], models }
      }
      let modelDown = false
      try {
        await testKey(settings)
      } catch (e) {
        if (!provider.modelsUrl || !isModelProblem(e)) throw e
        modelDown = true
      }
      if (!store(settings)) return
      setDraft('')
      if (modelDown) setError(MODEL_DOWN)
    } catch (e) {
      setError(aiErrorText(e) ?? '没成功，再试一次。')
    } finally {
      setBusy(false)
    }
  }

  function forget() {
    forgetAiSettings()
    setSaved(null)
    setError('')
  }

  return (
    <section className="progress-sync ai-chat" aria-label="AI 聊天">
      <h2>AI 聊天</h2>
      {saved ? (
        <>
          <p role="status">已连上 {providerById(saved.provider)?.name}。做开口任务时，角色会真的跟你聊。</p>
          {saved.models && (
            <label className="ai-model">用哪个模型
              <select value={saved.model} disabled={busy} onChange={(e) => void pickModel(e.target.value)}>
                {saved.models.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </label>
          )}
          <div className="ai-actions">
            {onBackToMission && <button className="play-btn" type="button" onClick={onBackToMission}>回到开口任务</button>}
            <button className="stop-btn" type="button" onClick={forget}>删除密钥</button>
          </div>
        </>
      ) : (
        <>
          <p>填上你自己的 API 密钥，开口任务里的角色就能真的跟你聊。费用由 AI 平台从你的账号里扣。</p>
          <form onSubmit={(e) => void save(e)}>
            {PROVIDERS.length > 1 && (
              <label>AI 平台
                <select value={providerId} onChange={(e) => { setProviderId(e.target.value); setError('') }}>
                  {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
            )}
            <label>{provider.name} 密钥
              <input type="password" autoComplete="off" autoCapitalize="off" spellCheck={false} required
                value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="sk-…" />
            </label>
            <button className="play-btn" disabled={busy || !draft.trim()}>{busy ? '正在测试…' : '测试并保存'}</button>
          </form>
          <a className="ai-link" href={provider.keyUrl} target="_blank" rel="noreferrer">去 {provider.name} 创建密钥</a>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <p className="backup-note">
        密钥只存在这台设备的浏览器里，不会进备份。你说的话和密钥只发给{provider.name}。别在公用电脑上填。
      </p>
    </section>
  )
}
