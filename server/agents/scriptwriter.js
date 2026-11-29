'use strict';

const crypto = require('crypto');
const config = require('../config');
const { chatJson } = require('../llm');
const demo = require('../demo/content');

// ---------- Prompts ----------

const OUTPUT_CONTRACT = `输出要求：只输出一个严格的 JSON 对象，不要 markdown 代码块，不要任何解释文字。结构如下：
{
  "title": "10字以内、有悬念的标题",
  "teaser": "一句话预告，制造好奇心",
  "segments": [{"speaker": "旁白", "text": "..."}],
  "expressions": [{"term": "", "pinyin": "", "meaningZh": "", "meaningEn": "", "example": "", "examplePinyin": ""}],
  "question": "中文开放式问题",
  "questionEn": "问题的英文翻译",
  "source": {"label": "", "note": "", "facts": "", "disclaimer": ""}
}
segments 里 speaker 用"旁白"或人物化名；全部正文必须用简体中文。expressions 必须正好 3 个。`;

const SHARED_STYLE = `你是中文学习应用「吃瓜学中文」的编剧 agent，专门把故事写成适合中文中级学习者（HSK4–5）收听的"吃瓜电台"小节目。

风格要求：
1. 口语化、有画面感，像朋友之间讲八卦，让人想一直听下去。
2. 总长度 280–420 个汉字，分成 4–6 段（segments），可以有旁白和一两句人物引语。
3. 词汇控制在 HSK4–5；自然嵌入 3 个值得学的新表达（口语词、成语、搭配均可，略高于学习者当前水平）。
4. 结尾用 question 提出一个开放式问题，邀请学习者发表看法，不要有标准答案。`;

const REAL_SYSTEM = `${SHARED_STYLE}

本条是【真实故事模式】：用户会提供一段真实经历（他们自己的，或注明来源的转述）。你的任务是"改编"，不是"创作"。

改编铁律：
1. 用化名（如 小A、小林、小周）代替一切真实人名；提到具体公司、学校、城市、平台账号时做模糊化处理（如"一家互联网公司""南方某大学"）。
2. 不得添加用户叙述之外的事实、指控或细节；不确定的内容用"据说、好像、听说"呈现。
3. source.facts 必须明确区分：哪些是用户明确说的（确定），哪些是模糊或无法确认的（不确定）。
4. source.label 固定为"真实经历改编"；source.note 写明"改编自用户提供的内容，人名与地点已做化名/模糊化处理"。
5. source.disclaimer 写明"本故事为语言学习改编，不指涉任何真实个人"。
6. 安全底线：如果原文涉及对可识别真实人物的严重指控，最大化匿名与模糊处理，不放大任何指控；如原文包含违法细节，只保留叙事所需的最少信息。`;

const FICTION_SYSTEM = `${SHARED_STYLE}

本条是【虚构故事模式】：用户给出一个主题或场景，你要原创一个故事。

创作要求：
1. 故事必须可信、贴近当代生活（职场、合租、大学、微信群、相亲、AI 工具、家庭群等），有具体的细节和人物。
2. 核心是一个让人忍不住想站队的社交两难，结局停在"悬而未决"，不给标准答案。
3. source.label 固定为"虚构故事"；source.note 写明"本故事由 AI 原创编写，人物与情节均为虚构，如有雷同纯属巧合"；source.facts 留空字符串。
4. source.disclaimer 写明"虚构故事仅供语言学习使用"。`;

// ---------- Validation / normalization ----------

function str(v, fallback = '') {
  return typeof v === 'string' ? v.trim() : fallback;
}

function validateStory(raw, mode) {
  if (!raw || typeof raw !== 'object') throw new Error('story JSON must be an object');

  const segments = Array.isArray(raw.segments)
    ? raw.segments
        .map((s) => ({ speaker: str(s && s.speaker, '旁白') || '旁白', text: str(s && s.text) }))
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
          note: str(
            src.note,
            '改编自用户提供的内容，人名与地点已做化名/模糊化处理。'
          ),
          facts: str(src.facts),
          disclaimer: str(
            src.disclaimer,
            '本故事为语言学习改编，不指涉任何真实个人。'
          ),
        }
      : {
          label: str(src.label, '虚构故事'),
          note: str(
            src.note,
            '本故事由 AI 原创编写，人物与情节均为虚构，如有雷同纯属巧合。'
          ),
          facts: '',
          disclaimer: str(src.disclaimer, '虚构故事仅供语言学习使用。'),
        };

  return {
    title: str(raw.title, '一个没有标题的瓜'),
    teaser: str(raw.teaser),
    segments,
    expressions: clean.slice(0, 3),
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

async function writeStory({ mode, input }) {
  if (!config.llmConfigured) {
    // Demo mode: canned story, explicitly NOT derived from the input.
    return finalize(demo.storyFor(mode, input), { mode, demoFlag: true });
  }

  const system = mode === 'real' ? REAL_SYSTEM : FICTION_SYSTEM;
  const user =
    mode === 'real'
      ? `【用户提供的真实经历或来源】\n${input}\n\n请改编成吃瓜电台小故事，遵守改编铁律。`
      : `【主题或场景】\n${input}\n\n请原创一个有社交两难的吃瓜故事。`;

  const raw = await chatJson({ system, user, temperature: 0.9 });
  const story = validateStory(raw, mode);
  return finalize(story, { mode, demoFlag: false });
}

module.exports = { writeStory, validateStory, REAL_SYSTEM, FICTION_SYSTEM };
