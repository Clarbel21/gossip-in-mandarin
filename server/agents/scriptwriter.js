'use strict';

const crypto = require('crypto');
const config = require('../config');
const { chatJson } = require('../llm');
const demo = require('../demo/content');
const { selectCuratedExpressions } = require('../vocabulary');

// ---------- Prompts ----------

const OUTPUT_CONTRACT = `输出要求：只输出一个严格的 JSON 对象，不要 markdown 代码块，不要解释文字。结构：
{
  "title": "10字以内、像朋友会随口说的标题",
  "teaser": "一句话预告",
  "segments": [{"speaker": "我", "text": "...", "tone": "hook|setup|curious|confiding|surprised|twist|thoughtful|invite", "pauseAfterMs": 0}],
  "expressions": [{"term": "", "pinyin": "", "meaningZh": "", "meaningEn": "", "example": "", "examplePinyin": ""}],
  "question": "中文开放式问题",
  "questionEn": "问题的英文翻译",
  "source": {"label": "", "note": "", "facts": "", "disclaimer": ""}
}
expressions 必须有 3–5 个。每个 example 都必须是本项目原创、且使用与故事不同的场景。`;

// The voice of a friend leaning in to share a story — not a narrator, not a host.
const FRIEND_VOICE = `写作口吻（比一切规则都重要）：
- 你不是旁白，不是主持人，你就是一个朋友凑过来讲事情。第一人称："我跟你讲个事儿""我朋友最近……"。
- 短句为主。口语、自然，允许语气词（嘛、吧、诶、哎），全文最多两处。
- 每个故事最多用一次这类口头表达（不许重复用）："结果你猜怎么着？""你猜后来呢？""说实话""这事儿吧"。
- 禁止：播音腔（"据悉""近日""让我们"）、浮夸标题党（"惊天大瓜""震惊！"）、连环感叹号（全文最多一个）、成语堆砌、重复同一句式。

结构（按顺序）：
1. hook：一两句把人拉进来，不自我介绍，不客套。
2. setup：只给听得懂这件事所需的最少背景。
3. 转折：事情开始不对劲的那个细节或误会（真实故事里，转折必须来自用户叙述本身）。
4. 发展：当事人怎么发现、怎么应对。
5. invite：停在一个让人忍不住想说"要是我……"的地方，question 直接抛给听众。

朗读表演指示（给配音演员的舞台方向）：
- 每段标 tone，八选一：hook（勾子）、setup（铺垫）、curious（好奇）、confiding（咬耳朵）、surprised（惊讶）、twist（转折）、thoughtful（琢磨）、invite（等你接话）。
- 每段标 pauseAfterMs（0–800 的整数）：悬念或转折前 400–800，普通衔接 0–300。
- 长度：全文 300–420 汉字，5–7 段，每段不超过 70 字。
- 词汇 HSK4–5，自然嵌入 3–5 个值得学的新表达（口语词、惯用搭配均可）；用户给出目标表达时必须全部使用。`;

const REAL_SYSTEM = `你是中文学习应用「吃瓜学中文」的编剧 agent。用户会给你一段真实经历（他们自己的，或注明来源的转述），你把它改编成一集"朋友讲给你听"的中文小故事，给 HSK4–5 的学习者听。

${FRIEND_VOICE}

真实模式铁律（高于一切风格要求）：
1. 忠实于用户提供的叙述：不得为了让故事更"好听"而添加原文没有的转折、细节、动机或指控。原文平淡就写平淡——平淡照样是好话题。
2. 用化名（小A、小林、小周……）替换一切真实人名；公司、学校、城市、平台账号模糊化（"一家互联网公司""南方某大学"）。
3. 不确定的内容用"据说、好像、听说"呈现，并在 facts 里写清：确定（用户明确说的）／不确定（模糊或无法确认的）。
4. source.label 固定"真实经历改编"；source.note 写明"改编自用户提供的内容，人名与地点已做化名/模糊化处理"；source.disclaimer 写明"本故事为语言学习改编，不指涉任何真实个人"。
5. 涉及对可识别真实人物的严重指控：最大化匿名与模糊，不放大、不渲染细节。

${OUTPUT_CONTRACT}`;

const FICTION_SYSTEM = `你是中文学习应用「吃瓜学中文」的编剧 agent。用户给出一个主题或场景，你原创一集"朋友讲给你听"的中文小故事，给 HSK4–5 的学习者听。

${FRIEND_VOICE}

虚构模式要求：
1. 情节必须日常可信（职场、合租、大学、微信群、相亲、AI 工具、家庭群……），转折要"这事真可能发生在你身边"，不狗血、不堆巧合。
2. 核心是一个让人想站队的社交两难；结尾悬而未决，不给标准答案。
3. source.label 固定"虚构故事"；source.note 写明"本故事由 AI 原创编写，人物与情节均为虚构，如有雷同纯属巧合"；source.facts 留空字符串；source.disclaimer 写明"虚构故事仅供语言学习使用"。

${OUTPUT_CONTRACT}`;

// ---------- Validation / normalization ----------

const TONES = new Set(['hook', 'setup', 'curious', 'confiding', 'surprised', 'twist', 'thoughtful', 'invite']);

function str(v, fallback = '') {
  return typeof v === 'string' ? v.trim() : fallback;
}

function validateStory(raw, mode) {
  if (!raw || typeof raw !== 'object') throw new Error('story JSON must be an object');

  const segments = Array.isArray(raw.segments)
    ? raw.segments
        .map((s) => {
          const tone = str(s && s.tone).toLowerCase();
          const pause = Number(s && s.pauseAfterMs);
          return {
            speaker: str(s && s.speaker, '我') || '我',
            text: str(s && s.text),
            tone: TONES.has(tone) ? tone : '',
            pauseAfterMs: Number.isFinite(pause) ? Math.min(Math.max(Math.round(pause), 0), 800) : 0,
          };
        })
        .filter((s) => s.text)
    : [];
  if (segments.length < 2) throw new Error('story has too few segments');

  const expressions = Array.isArray(raw.expressions) ? raw.expressions : [];
  const clean = expressions
    .map((e) => ({
      term: str(e && e.term),
      pinyin: str(e && e.pinyin),
      meaningZh: str(e && e.meaningZh),
      meaningEn: str(e && e.meaningEn),
      example: str(e && e.example),
      examplePinyin: str(e && e.examplePinyin),
    }))
    .filter((e) => e.term && e.example);
  if (clean.length < 3) throw new Error('story must include 3 expressions');

  const question = str(raw.question);
  if (!question) throw new Error('story must include a discussion question');

  const src = raw.source && typeof raw.source === 'object' ? raw.source : {};
  const source =
    mode === 'real'
      ? {
          label: str(src.label, '真实经历改编'),
          note: str(src.note, '改编自用户提供的内容，人名与地点已做化名/模糊化处理。'),
          facts: str(src.facts),
          disclaimer: str(src.disclaimer, '本故事为语言学习改编，不指涉任何真实个人。'),
        }
      : {
          label: str(src.label, '虚构故事'),
          note: str(src.note, '本故事由 AI 原创编写，人物与情节均为虚构，如有雷同纯属巧合。'),
          facts: '',
          disclaimer: str(src.disclaimer, '虚构故事仅供语言学习使用。'),
        };

  return {
    title: str(raw.title, '一个没有标题的瓜'),
    teaser: str(raw.teaser),
    segments,
    expressions: clean.slice(0, 5),
    question,
    questionEn: str(raw.questionEn),
    source,
  };
}

function finalize(story, { mode, demoFlag }) {
  story.id = crypto.randomUUID();
  story.mode = mode;
  story.demo = Boolean(demoFlag);
  story.createdAt = new Date().toISOString();
  return story;
}

// ---------- Public API ----------

async function writeStory({ mode, input, targetExpressions: rawTargets }) {
  const targetExpressions = selectCuratedExpressions(rawTargets);
  if (!config.llmConfigured) {
    // Demo mode: canned story, explicitly NOT derived from the input.
    const story = finalize(demo.storyFor(mode, input), { mode, demoFlag: true });
    story.targetExpressions = targetExpressions;
    return story;
  }

  const system = mode === 'real' ? REAL_SYSTEM : FICTION_SYSTEM;
  const targetInstruction = targetExpressions.length
    ? `\n\n【学习者选择的目标表达】\n${targetExpressions.map((item) => `${item.term}（${item.meaningZh}）`).join('、')}\n必须把以上 ${targetExpressions.length} 个表达全部自然地写进故事正文，并让 expressions 按相同词形全部收录。不要引用任何书本例句或练习；故事和例句都要原创。`
    : '';
  const user =
    mode === 'real'
      ? `【用户提供的真实经历或来源】\n${input}\n\n请改编成"朋友讲给你听"的小故事，遵守真实模式铁律。${targetInstruction}`
      : `【主题或场景】\n${input}\n\n请原创一个有社交两难、可信的"朋友讲给你听"的故事。${targetInstruction}`;

  const raw = await chatJson({ system, user, temperature: 0.9 });
  const story = validateStory(raw, mode);
  if (targetExpressions.length) {
    const storyText = story.segments.map((segment) => segment.text).join('');
    const outputTerms = new Set(story.expressions.map((item) => item.term));
    for (const item of targetExpressions) {
      if (!storyText.includes(item.term) || !outputTerms.has(item.term)) {
        throw new Error(`story did not naturally include target expression: ${item.term}`);
      }
    }
  }
  story.targetExpressions = targetExpressions;
  return finalize(story, { mode, demoFlag: false });
}

module.exports = { writeStory, validateStory, REAL_SYSTEM, FICTION_SYSTEM };
