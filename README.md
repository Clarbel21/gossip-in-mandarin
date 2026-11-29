# 🍉 吃瓜学中文 · Gossip in Mandarin

通过"吃瓜"练中文口语：听一段八卦故事 → 学三个地道表达 → 像和母语者聊天一样说出你的看法。

Learn Mandarin by gossiping: listen to a juicy story, pick up three natural expressions, then discuss it aloud like you would with a native speaker. Target level: **HSK 4–5**, a few new expressions per story.

## 快速开始 / Quick start

```bash
git clone https://github.com/Clarbel21/gossip-in-mandarin.git
cd gossip-in-mandarin
npm install
npm start          # → http://127.0.0.1:3000
```

没有任何密钥也能运行：应用会进入**演示模式**（见下文）。

## 配置 / Configuration

```bash
cp .env.example .env   # 然后填入你的 key
```

| 变量 | 说明 |
|---|---|
| `PORT` | 服务端口，默认 `3000` |
| `LLM_PROVIDER` | `openai` / `deepseek` / `zhipu` / `moonshot` / `custom`（决定默认 base URL） |
| `LLM_BASE_URL` | 任意 OpenAI 兼容接口地址（覆盖 provider 默认值） |
| `LLM_API_KEY` | LLM 密钥（**只在服务器端使用**） |
| `LLM_MODEL` | 模型名，如 `gpt-4o-mini`、`deepseek-chat`、`glm-4-flash` |
| `LLM_JSON_MODE` | `auto`（默认，先试 JSON 模式失败自动降级）/ `on` / `off` |
| `VOICE_PROVIDER` | `browser`（默认）/ `azure`（微软神经语音，服务端合成）/ `openai`（服务端合成） |
| `TTS_BASE_URL` / `TTS_API_KEY` / `TTS_MODEL` / `TTS_VOICE` | 服务端 TTS（OpenAI 兼容 `/audio/speech`）；未填时回退到 LLM 的配置 |
| `AZURE_SPEECH_KEY` / `AZURE_SPEECH_REGION` | Azure 语音服务密钥与区域（如 `eastasia`），`VOICE_PROVIDER=azure` 时使用 |

示例（DeepSeek）：

```env
LLM_PROVIDER=deepseek
LLM_API_KEY=sk-xxx
LLM_MODEL=deepseek-chat
```

**安全**：所有密钥只存在于服务器环境变量 / `.env`（已被 `.gitignore` 忽略）。浏览器只拿到布尔型的能力标志（是否演示模式等），永远接触不到密钥。请不要把 `.env` 提交进仓库。

## 演示模式 / Demo mode（诚实声明）

未配置 `LLM_API_KEY` 时，应用仍可完整体验流程，但：

- 故事与对话回复是**内置的固定示例**，界面上会用横幅和标签明确标注「演示示例（非按你的输入生成）」；
- 演示内容**不会**伪装成根据你的输入生成；
- 朗读使用浏览器内置语音，语音输入仍取决于浏览器支持。

## 多 Agent 工作流 / Multi-agent workflow

```
浏览器 (public/)                服务器 (server/)
┌──────────────────┐           ┌─────────────────────────────┐
│ 选模式 → 写话题    │  ──POST──▶│ /api/stories                │
│                  │           │   └─ Scriptwriter agent     │
│                  │           │       (real 改编 / fiction 原创，│
│ ▶ 朗读 · 变速 · 回放│◀──JSON───┤        各自独立 system prompt)│
│   (TTS provider:  │           │                             │
│    browser/服务端) │           │ /api/chat                   │
│ 🎤 说 or ⌨️ 打字    │  ──POST──▶│   └─ Conversation partner   │
│ 对话 · 追问 · 更自然的说法│◀──JSON──┤       agent (接话+追问+润色) │
└──────────────────┘           └─────────────────────────────┘
```

- **Scriptwriter agent**（`server/agents/scriptwriter.js`）：每集像**朋友凑过来讲事情**——快钩子 → 最少背景 → 意外细节/误会 → 停在让人想接话的结尾。短句、口语、自然语气词；"结果你猜怎么着？"每集最多一次；禁播音腔、禁浮夸标题党、感叹号最多一个。每段附带**表演指示**（`tone`：hook/curious/confiding/surprised/twist…，`pauseAfterMs`：转折前的停顿），文字稿里以小标签展示。真实模式铁律：忠实于用户叙述，**不得为了好听加原文没有的转折**；化名、模糊化、`facts` 区分"确定/不确定"。
- **Voice narrator**（`public/app.js` 的 `Player` + `server/tts.js`）：三种可替换的语音提供方
  - `browser`（默认）：浏览器 Web Speech API，自动按"最自然"排序挑选中文声音。**用 Microsoft Edge 打开就是微软晓晓/云希 "Online (Natural)" 神经语音**——和微软翻译器同一个音色，零配置。
  - `azure`：官方 Azure 语音服务，服务端合成 **同一批微软神经语音**（`zh-CN-XiaoxiaoNeural` 等），任何浏览器都能听，界面可直接切换晓晓/云希/云扬/晓伊/东北话/粤语/台湾腔。免费层每月约 50 万字符。
  - `openai`：任意 OpenAI 兼容 `/audio/speech` 端点。
  - 支持选声、0.8–1.5x 变速、播放/暂停/重播/点任意段落重听、朗读时高亮文字稿；服务端合成失败会自动回退浏览器朗读。
  - **风格诚实声明**：浏览器语音（含 Edge）只支持文字+停顿，**没有**可控制的情感风格；`style="chat"` 仅在使用 Azure 时由服务端 SSML 生效，若被拒绝会自动降级为普通朗读。
  - **试听间**：`/compare.html` — 同一集剧本，A/B 对比浏览器语音与微软 Azure 神经语音（含三集内置示例节目）。
- **Conversation partner**（`server/agents/partner.js`）：接话共情 → 一个开放式追问 → 一条"更自然的说法"建议。刻意**不**逐句纠错，鼓励你继续说；用英文/拼音回答时会温柔地请你用中文再来一遍。

## 两种模式 / Two story modes

1. **真实故事 🕵️**：你提供真实经历（或带来源的转述）。页面提供隐私提醒和「一键脱敏」按钮（替换邮箱/链接/手机号/@账号），人名地名建议自行化名。生成结果带「真实经历改编」标注 + 来源说明 + 确定/不确定的区分 + 免责声明。
2. **虚构故事 🎭**：你给一个话题，AI 原创一个有社交两难的故事，明确标注「虚构故事」。

主流程：选模式 → 选择 3–5 个原创策划的目标表达 → 给话题 → 听故事 →（可选）看文字稿 → 说出看法 → 检查/编辑语音识别文字 → 发送 → 得到自然回应和追问 → 回顾自己用过的表达。

目标表达来自仓库内的原创小型策划表，不包含书籍正文、例句或练习。配置 LLM 后，编剧会把所选表达全部自然写进原创故事；对话伙伴会参考故事全文、最近 12 条对话与尚未使用的目标表达来追问。演示模式只演示选择和使用记录，内置故事不会伪装成按所选表达生成。

## 测试 / Tests

```bash
npm test
```

覆盖：健康检查不泄露密钥、输入校验、虚构/真实两种模式的来源标注、演示内容不冒充输入生成结果、对话伙伴的三段式回复、空消息拒绝、演示模式服务端 TTS 明确不可用、静态页面可达。

## 目录结构 / Structure

```
server/
  config.js              # .env 加载与 provider 配置（密钥不出服务器）
  llm.js                 # OpenAI 兼容 chat 客户端 + 健壮的 JSON 提取
  index.js               # Express 路由：/api/health /api/stories /api/chat /api/tts
  tts.js                 # 可选的服务端 TTS（VOICE_PROVIDER=openai）
  agents/scriptwriter.js # 编剧 agent：真实改编 / 虚构原创两套 prompt + 结构校验
  agents/partner.js      # 对话伙伴 agent prompt + 回复校验
  demo/content.js        # 演示模式的内置示例（明确标注，绝不冒充生成）
public/
  index.html / styles.css / app.js   # 无构建步骤的移动端优先前端
test/server.test.js      # node --test 端到端 API 测试
```

## 现状与规划 / Status

**已实现（MVP）**：两种故事模式、来源与隐私标注、演示模式、三选一的朗读提供方（browser / azure / openai，变速/暂停/重播/段落高亮/选声）、语音输入（停止后先检查/编辑识别文字，不会自动发送；不支持时可打字）、携带故事全文和最近对话的对话伙伴、3–5 个目标表达的选择与使用记录、可配置 LLM/TTS 提供方、端到端测试。

**规划中**：逐句跟读打分、故事历史收藏（localStorage/数据库）、HSK 等级可调、多说话人对话式朗读、服务端会话记忆、更多 TTS 提供方（ElevenLabs 等）、导出表达卡片。

> 关于"免密钥的 Edge 朗读接口"：微软自 2025 年起对非 Edge 客户端关闭了 unofficial 接口（返回 401，实测于 2026-11），所以本项目不内置绕过方案。要微软音色：用 Edge 打开本应用（零配置），或填一个免费的 Azure 密钥（官方渠道，同一批声音）。

## License

MIT
