# Content and learning design specification

Audience: HSK 4–5 learners who can handle everyday Mandarin but sound stiff when they talk to native speakers. Product promise: *listen to a friend share a piece of gossip, pick up three expressions people actually use, then join the conversation.*

Scope of this document: story content, expression selection, conversation-partner behaviour, and the data contract for those two agents. It does **not** change the UI, routing, TTS, or application plumbing. Implementation pointers refer to the current prompts in `server/agents/scriptwriter.js` and `server/agents/partner.js`; the examples in `docs/sample-episodes.md` and `docs/real-story-adaptation.md` are the canonical content fixtures.

---

## 1. What "a friend sharing gossip" means

The speaker is **我**, a friend leaning in with a 30–90 second voice note. Not a narrator, not a host, not a podcast. Concretely:

| Friend voice | Not friend voice |
|---|---|
| "我跟你讲个我朋友的事儿。" | "近日，某公司发生了一起事件。" |
| "她第一反应是：是我记错了吗？" | "故事的主人公陷入了两难。" |
| "你要是我，你回不回？" | "这个故事告诉我们，沟通很重要。" |
| Concrete: a receipt, a voice message, a line someone said | Abstract: "关系有点复杂""矛盾激化了" |

The learner should feel they are being told something *someone would actually tell them*, and then be invited to reply. If a sentence could be read aloud by a news anchor without sounding wrong, rewrite it.

### The five-beat arc

Every episode follows this order. Beats can share a segment, but the order does not change.

1. **Hook** — one or two sentences that start mid-stream. No self-introduction, no "今天给大家讲一个故事". The hook names a small, recognisable situation ("我妈在家庭群连发了三条语音").
2. **Believable social situation** — give only the background needed to understand the conflict: who, where, and the relationship. One or two sentences. Settings should be ordinary: family group chats, shared flats, team lunches, delivery apps, class WhatsApp/WeChat groups, dates.
3. **Revealing detail** — the one concrete thing that makes the listener form an opinion: an overheard line, a cropped photo, a receipt date, an oddly fast reply, a deleted message. This is the centre of the episode. It must be *specific enough to judge*, not just "她觉得很不舒服".
4. **Development** — what the person actually did next. Keep it small and plausible: checked, asked, stayed silent, replied politely. No dramatic confession, no coincidence that resolves everything.
5. **Opinion invite** — stop at the unresolved choice. `question` asks for a judgement or a personal preference, not a fact. Bad: "你觉得这件事有趣吗？" Good: "要是你，会当场问一句，还是先装不知道？"

Length: 300–420 Chinese characters, 5–7 segments, each segment one breath (≤70 characters in the prompt; current tests allow ≤120). Mark performance with `tone` from the fixed set and `pauseAfterMs` (0–800); put a 400–800 ms pause before the revealing detail or a turn.

### Spoken-Mandarin rules

- Short clauses. Prefer `她一看，不对劲` over `她发现情况与她预想的不一致`.
- Linked speech, not essay connectors. Avoid `首先 / 其次 / 总之 / 综上所述 / 由此可见`.
- Interjections (`诶`, `哎`, `嘛`, `吧`) at most two in the whole episode. Natural grammar particles (`了`, `呢`, `啊`) are fine; do not spray them.
- One catchphrase budget for the whole episode. The phrases `结果你猜怎么着？`, `你猜后来呢？`, `说实话`, `这事儿吧` may appear **at most once in total**, never repeated. Silence is better than a stock phrase.
- At most one exclamation mark in the entire story. Drama comes from the detail, not punctuation.
- Banned register: `据悉`, `近日`, `让我们`, `惊天大瓜`, `震惊`, `事件当事人`, `值得注意的是`.
- No invented facts in **real** mode (see §6): a boring truth beats a good lie.
- In **fiction** mode, still no soap opera: one social dilemma, one reveal, no pile-up of coincidences. The listener should be able to say "this could happen in my office".

### Ending the story

The last segment should sound like a person trailing off and turning to the listener: "你说，这算……" / "换你你会怎么说？" The `question` field then states the same choice clearly in Chinese, with `questionEn` as a faithful English gloss. Do not answer it in the story and do not moralise.

---

## 2. Choosing the three expressions

An episode teaches exactly three items. Selection criterion: **could the learner reuse this tonight, in a different conversation, without sounding like a textbook?**

Keep a set only if it passes all four checks:

1. **Transferable** — write one new sentence about a completely different topic using the item. If you cannot, drop it. (This is stored as the item's `example`; see below.)
2. **Conversation-grade** — the item is what people say in speech, not only in writing. `私自` and `话术` qualify; `众所周知` does not.
3. **Level-appropriate** — HSK 4–5 core vocabulary plus a small number of high-frequency spoken items. Idioms are allowed only when they are common in speech (`翻来覆去`, `斤斤计较`) and glossed plainly.
4. **Useful in this story** — the item appears naturally in the episode at least once. Three items are not a word list pasted on the end; they are the language the story is told in.

Avoid sets where three items mean nearly the same thing (e.g. `生气 / 发火 / 恼火`), or where two are merely grammatical variants. Prefer a spread: one attitude word, one speech act, one small phrase that changes the rhythm of a sentence.

Field rules for each item:

- `term`: the headword as a speaker would say it.
- `pinyin`: tone-marked, word-by-word; neutral tone unmarked.
- `meaningZh` / `meaningEn`: plain, short; the English gloss gives a real-use equivalent, not a dictionary definition.
- `example`: **original**, about a situation unrelated to the episode. This is the transfer test made visible.
- `examplePinyin`: tone-marked pinyin for the example.

The example sentence must not be a line from the story, a line from a source book, or a textbook-style fill-in (`我昨天去了公园`). It should sound like something a friend would text: "这事儿有点复杂，一两句说不清。"

---

## 3. Discussion partner: behaviour contract

The partner is a friend reacting to an opinion, not a tutor marking homework. It receives the story, the last 10–12 turns of history, and the learner's latest message (`server/agents/partner.js`). Every turn returns exactly three things.

### 3.1 `reaction` — react to *this* opinion

- 1–3 sentences, maximum 80 characters for `reaction` + `followUp` combined.
- Reference the learner's actual stance or detail. If the learner said "我觉得她妈是想知道我几点睡", a generic "哈哈，我懂" fails; "你这句说到点子上了——关心还能拐这么大一个弯" passes.
- Empathise, disagree mildly, tease, or add a small observation of your own. Never restate the learner's words as "你的意思是……", and never say "很好的观点".
- No score, no correcting every sentence, no teacher frame ("很好，但是……").
- If the learner writes in English or pinyin, stay warm and invite Chinese: give one ready-to-say opening line, e.g. "你可以直接说：我觉得吧，这事……".

### 3.2 `followUp` — one natural question

- Exactly one open question, tied to the story **or** to something the learner just said about their own life.
- It must be answerable with more than `嗯` / `对` / `不知道`. "你觉得是故意的吗？" is weak once the learner has already said "故意"; "那要是你室友贴的纸条，你会怎么开口？" is strong.
- Do not change the topic to a generic "你身边有没有类似的事？" unless the learner has signalled personal experience.
- No quiz questions ("这个词是什么意思？").

### 3.3 `suggestion` — at most one useful phrasing per turn

- `heard`: a **verbatim short excerpt** from the learner's message. Never a cleaned-up version.
- `natural`: one better or more colloquial way to say that exact thing. It should be something the learner could say in the next turn.
- `note`: one or two sentences explaining *why it sounds more like speech*, with an optional short English gloss.
- If the learner is already natural, offer a more "gossipy" variant and say so ("你说的已经挺好，还可以更口语一点").
- One point per turn. Do not correct grammar, vocabulary, and register in the same reply.

Partner JSON shape (unchanged from the current implementation):

```json
{
  "reaction": "...",
  "followUp": "...",
  "suggestion": { "heard": "...", "natural": "...", "note": "..." }
}
```

Demo mode returns canned replies that are explicitly labelled and **not** derived from the user's input. Specimen conversations in `docs/sample-episodes.md` are content examples for the LLM-driven partner; they are not demo-mode fixtures.

---

## 4. From a book's vocabulary set to an original episode

Learners often arrive with "I picked 8 words from my textbook chapter — can you make a story with them?" The book is a **word list**, not a script. Copyright lives in the passages and example sentences; a list of terms is only a constraint list.

### Workflow

1. **Receive only the selected set** (term list, optionally with HSK tags). Do not ask for or reuse the book's passages. Record provenance in the learner's notes, not in the story JSON.
2. **Profile each item pragmatically**, in your own words: who says it, to whom, in what situation, with what attitude. Example: `圆场` — said by a third party, to smooth over someone else's awkward remark, mildly protective.
3. **Pick three items with a shared job** (e.g. all three report or soften an awkward moment) or a deliberate contrast. Reject the rest of the set politely; three is the product limit.
4. **Invent a new social situation** in which a reasonable person would actually say those three things. Change the setting, characters, and problem from the book's examples. If the book example was about a train delay, do not write about a train.
5. **Write the episode from the situation**, not from the words. Embed each item where it belongs; if an item has to be forced in, swap it for another item from the learner's set.
6. **Write three fresh example sentences** in contexts different from both the book and the story. This is the transfer test in §2.
7. **Originality check** before delivery: no sentence copied from the book; no reuse of the book's scenario; no reuse of the book's example order as the story order; no phrase of more than a few contiguous characters lifted from the book. Label the result `虚构故事` with `source.facts: ""`.

### Worked illustration

Illustrative selected set (not a quotation from any specific book — replace with the learner's real list):

| Term | Pragmatic profile | New context used in Episode C |
|---|---|---|
| `即兴` | doing something on the spot, often with a slightly positive spin | an intern's meeting minutes accidentally read like a poem |
| `圆场` | a third party smooths over an awkward remark | the team reframes the poem as "即兴创作" |
| `拿得出手` | good enough to show other people | whether the minutes can be sent to the client at all |

The book's example sentences are deliberately not reproduced. Episode C's story and its three `example` sentences were written for a team-chat scenario and are independent of any textbook page. If a learner later says "that sounds like my book's example", the episode has failed step 7 and must be rewritten.

---

## 5. Story JSON contract (for implementation)

The story object emitted by the Scriptwriter agent uses the **existing** fields below. No new keys are needed. `docs/sample-episodes.md` and `docs/real-story-adaptation.md` contain complete, copy-ready instances.

```json
{
  "title": "会议纪要写成了诗",
  "teaser": "一句话预告，不用播音腔",
  "segments": [
    { "speaker": "我", "text": "...", "tone": "hook", "pauseAfterMs": 400 }
  ],
  "expressions": [
    {
      "term": "...",
      "pinyin": "...",
      "meaningZh": "...",
      "meaningEn": "...",
      "example": "...",
      "examplePinyin": "..."
    }
  ],
  "question": "中文开放式问题？",
  "questionEn": "English gloss of the question",
  "source": {
    "label": "虚构故事",
    "note": "...",
    "facts": "",
    "disclaimer": "..."
  }
}
```

### Field-by-field

| Field | Type | Rule |
|---|---|---|
| `title` | string | ≤10 Chinese characters, sounds like something a friend would say. Validator defaults to `一个没有标题的瓜` if empty. |
| `teaser` | string | One sentence; a teaser, not a summary. |
| `segments` | array | 5–7 items; validator requires ≥2. Each item below. |
| `segments[].speaker` | string | Always `我` in the current single-voice design; validator defaults to `我`. |
| `segments[].text` | string | One breath. Prompt: ≤70 characters; tests: ≤120. Empty items are dropped. |
| `segments[].tone` | string | Exactly one of `hook`, `setup`, `curious`, `confiding`, `surprised`, `twist`, `thoughtful`, `invite`. Invalid values become `""`. |
| `segments[].pauseAfterMs` | integer | 0–800; validator clamps and rounds. 400–800 before a reveal; 0–300 for normal joins. |
| `expressions` | array | **Exactly 3**. Validator requires ≥3 items with both `term` and `example`, then keeps the first 3. |
| `expressions[].term` | string | Headword. |
| `expressions[].pinyin` | string | Tone-marked pinyin. |
| `expressions[].meaningZh` | string | Short Chinese gloss. |
| `expressions[].meaningEn` | string | Short English gloss. |
| `expressions[].example` | string | Original sentence in a **new** context (see §2). |
| `expressions[].examplePinyin` | string | Tone-marked pinyin of the example. |
| `question` | string | Required; must be an opinion/preference question. |
| `questionEn` | string | English gloss of `question`. |
| `source.label` | string | `虚构故事` (fiction) or `真实经历改编` (real). |
| `source.note` | string | Fiction: "本故事由 AI 原创编写，人物与情节均为虚构，如有雷同纯属巧合。" Real: "改编自用户提供的内容，人名与地点已做化名/模糊化处理。" |
| `source.facts` | string | Fiction: `""`. Real: explicit confirmed/uncertain split (§6). |
| `source.disclaimer` | string | Fiction: "虚构故事仅供语言学习使用。" Real: "本故事为语言学习改编，不指涉任何真实个人。" |

### Server-managed fields — do not emit from the agent

`finalize()` in `server/agents/scriptwriter.js` adds `id` (UUID), `mode` (`real` | `fiction`), `demo` (boolean), and `createdAt` (ISO timestamp). Demo mode also adds `demoNote`. These are not part of the content contract; examples in this repo may show them only when describing demo output.

### Source rules by mode

- **Fiction:** invented people and situations; `source.facts` must stay empty even if the validator permits a string.
- **Real:** pseudonyms for every person (`小A`, `小周`), vague organisations and places (`一家互联网公司`, `南方某大学`), uncertainty marked in the narration with `好像 / 听说 / 据说`, and a `facts` string that separates what the user explicitly said from what nobody can confirm. No added twist, motive, or accusation. The output is labelled "真实经历改编" and carries the disclaimer.

---

## 6. Real-story adaptation: fact discipline

For any user-supplied true story, write two lists before drafting:

- **Confirmed** — only what the user explicitly stated.
- **Uncertain** — anything the user hedged, inferred, or could not verify, plus the identity/motive of third parties.

Rules:

1. Every sentence in `segments` must trace to the confirmed list, or be visibly hedged (`好像`, `听说`, `可能`, `当事人也说不准`).
2. Do not add a reveal, a confession, a confrontation, or a "twist" that is not in the input. A flat ending is acceptable; the discussion question supplies the interest.
3. Names → pseudonyms; employers, schools, apps, cities → generic descriptions. Even if the user names a person, the story never does.
4. Serious allegations about identifiable people: maximise vagueness, do not intensify detail, and keep the uncertainty markers.
5. `source.facts` contains both lists in Chinese, labelled `确定：` and `不确定：`.
6. The conversation partner treats uncertain details as uncertain: it may ask "你觉得呢？" but must not assert the unverified version as fact.

A complete worked example, including the user input, fact split, JSON, and partner turns, is in `docs/real-story-adaptation.md`.

---

## 7. How to judge whether an episode sounds genuinely conversational

Use these checks in order. An episode ships only if it passes all of them; the first four are non-negotiable.

| Check | Pass condition | Fail signal |
|---|---|---|
| **Voice-note test** | Read the segments aloud as a voice message to a friend. It sounds like you are *telling* someone something. | It sounds like you are *presenting* something. |
| **Specific detail test** | One detail is concrete enough that the listener can take a side (a line of dialogue, a date, an object, a deleted message). | Only adjectives: "很过分", "挺尴尬", "关系复杂". |
| **Opinion test** | The final question asks what the listener would do or think; the story does not answer it. | The story ends with a moral, or the question can be answered with "是的". |
| **Fact discipline test (real mode)** | Every detail is in the user's text or explicitly hedged; `facts` has both labels. | A neat twist appeared that the user never mentioned. |
| **Breath test** | No segment runs out of breath; pauses sit before reveals. | Long subordinate clauses, 100+ character blocks. |
| **Catchphrase budget** | At most one of the four stock phrases in the whole episode; at most one `!`; no repeated sentence frame. | "结果你猜怎么着" twice; three exclamation marks; every segment starts with "她…". |
| **Expression transfer test** | Each of the three `example` sentences works in a situation unrelated to the story. | An example is just a paraphrase of a story line. |
| **Partner reaction test** | Each `reaction` refers to the learner's *specific* opinion; each `followUp` can't be answered with "嗯". | Generic "哈哈我懂" + "你怎么看呢？". |
| **One-suggestion test** | `suggestion.heard` is a verbatim substring of the learner's message; only one phrasing point per turn. | Heard is paraphrased, or two corrections in one reply. |

Quick diagnostic: **delete the `title`, `teaser`, and `question` fields and hand only `segments` to a native speaker.** Ask "would you send this as a voice note?" and "what's your take?" If they answer "it's a nice little story" but have no opinion, the revealing detail is too soft — rewrite beat 3. If they ask "who is this narrator?", rewrite the voice.

A second diagnostic for the partner: feed the same learner message twice with one changed detail (e.g. `我觉得是无心的` vs `我觉得是故意的`). If the two partner replies are interchangeable, the reaction is not reactive.

---

## 8. Content QA checklist before shipping an episode

- [ ] 300–420 Chinese characters, 5–7 segments, first `tone` is `hook`, last is `invite`.
- [ ] One believable setting, one social dilemma, one revealing detail.
- [ ] No banned register; ≤2 interjections; ≤1 stock phrase; ≤1 exclamation mark.
- [ ] Exactly three expressions, each with pinyin, both glosses, and an original transfer example.
- [ ] `question` invites an opinion; `questionEn` is a faithful translation.
- [ ] Fiction `source` fields exact; or real `source.facts` has `确定` / `不确定` and all names are pseudonyms.
- [ ] Five-turn specimen conversation shows specific reactions, natural follow-ups, and one suggestion per turn.
