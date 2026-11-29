'use strict';

// Canned content used ONLY when no LLM key is configured.
// Rule: demo output is always loudly labelled and is never presented as
// something generated from the user's input.

const DEMO_NOTE =
  '演示内容：这是内置示例，与你的输入无关。配置 AI 密钥后即可根据你的话题生成故事。';

// ---------- Demo fictional story ----------
const DEMO_FICTION = {
  title: '合照里没有她',
  teaser: '团建拍的合照发到朋友圈，新来的实习生发现，自己站的位置被裁掉了……',
  segments: [
    { speaker: '旁白', text: '上周六，公司组织去郊外团建，拍了好多合照。周一早上，新来的实习生小周打开朋友圈，一下子愣住了。' },
    { speaker: '旁白', text: '带她的师姐小林发了一条朋友圈，配图正是那张合照，配文写着："团队越来越大，一起加油！"可是照片的右边，明显被人裁掉了一块——裁掉的正好是小周站的位置。' },
    { speaker: '小周', text: '"是没注意，还是故意的呢？"' },
    { speaker: '旁白', text: '更微妙的是，组里的同事都在下面点了赞，还有人评论说"氛围真好"，却没有一个人提到小周。中午吃饭的时候，平时跟小周最熟的小郑小声说："你别多心，可能就是随手一发。"可另一个同事却悄悄告诉她："她之前就跟我抱怨，说带实习生太累了，纯属给自己找活儿干。"' },
    { speaker: '旁白', text: '下午，小周发现那张照片已经删掉了。小林还给她点了一杯奶茶外卖，附了一句话："照片拍得不好，我重新发一张。"小周盯着手机，不知道该不该回。' },
  ],
  expressions: [
    {
      term: '多心',
      pinyin: 'duō xīn',
      meaningZh: '误会别人的意思，想得太多',
      meaningEn: 'to read too much into things; be oversensitive',
      example: '你别多心，她可能只是没看见你的消息。',
      examplePinyin: 'nǐ bié duōxīn, tā kěnéng zhǐshì méi kànjiàn nǐ de xiāoxi.',
    },
    {
      term: '微妙',
      pinyin: 'wēi miào',
      meaningZh: '说不清楚、很敏感，需要小心的',
      meaningEn: 'subtle; delicate (of a situation or relationship)',
      example: '他们俩的关系有点微妙，见了面都不打招呼。',
      examplePinyin: 'tāmen liǎ de guānxi yǒudiǎn wēimiào, jiànle miàn dōu bù dǎ zhāohu.',
    },
    {
      term: '纯属',
      pinyin: 'chún shǔ',
      meaningZh: '完全是（某种性质），常用于"纯属误会"',
      meaningEn: 'purely; purely a case of…',
      example: '他没回消息是因为在开会，纯属误会，你别往心里去。',
      examplePinyin: 'tā méi huí xiāoxi shì yīnwèi zài kāihuì, chúnshǔ wùhuì, nǐ bié wǎng xīnli qù.',
    },
  ],
  question: '你觉得小林是没注意，还是故意的？如果你是小周，你会回复那条"重新发一张"的消息吗？',
  questionEn: 'Was Xiaolin careless or deliberate? If you were Xiaozhou, would you reply to her message?',
  source: {
    label: '虚构故事',
    note: '本故事由 AI 原创编写，人物与情节均为虚构，如有雷同纯属巧合。',
    facts: '',
    disclaimer: '虚构故事仅供语言学习使用。',
  },
};

// ---------- Demo "real story" adaptation (sample only) ----------
const DEMO_REAL = {
  title: '化妆品的秘密',
  teaser: '她新买的粉底液，一个月就见了底。可是，她明明只用过两次……',
  segments: [
    { speaker: '旁白', text: '这是根据一段用户投稿改编的小故事，人名都是化名。小美跟两个女生合租，平时感情不错。可上个月她发现一件怪事：自己新买的粉底液，明明只用过两次，一个月就见了底。' },
    { speaker: '小美', text: '"是我记错了，还是有人动了它？"' },
    { speaker: '旁白', text: '她没有立刻翻脸，而是在瓶子上偷偷做了个小记号。几天以后，记号不见了，粉底液也又少了一截。又过了几天，室友小C主动来找她，承认说："以为是公共的，就随便用了。"' },
    { speaker: '旁白', text: '小美心里有点不是滋味：东西不值多少钱，可没经过同意就私自用，还是让她不太舒服。她也开始犹豫：要不要说出来？说了，会不会显得自己斤斤计较？' },
    { speaker: '旁白', text: '据说后来，她们半开玩笑地把这事聊开了，合租群里还多了条新规矩："想借东西，先问一声。"' },
  ],
  expressions: [
    {
      term: '翻脸',
      pinyin: 'fān liǎn',
      meaningZh: '突然变脸、发火，跟人闹翻',
      meaningEn: 'to suddenly turn hostile; fall out with someone',
      example: '他一听这话就翻脸了，谁劝都没用。',
      examplePinyin: 'tā yītīng zhè huà jiù fānliǎn le, shéi quàn dōu méiyòng.',
    },
    {
      term: '私自',
      pinyin: 'sī zì',
      meaningZh: '没经过同意就（做某事）',
      meaningEn: 'without permission',
      example: '未经同意，不能私自翻别人的东西。',
      examplePinyin: 'wèijīng tóngyì, bùnéng sīzì fān biérén de dōngxi.',
    },
    {
      term: '斤斤计较',
      pinyin: 'jīn jīn jì jiào',
      meaningZh: '对小事算得太清楚、太较真',
      meaningEn: 'to fuss over trifles; haggle over every little thing',
      example: '都是朋友，别这么斤斤计较啦。',
      examplePinyin: 'dōu shì péngyou, bié zhème jīnjīn-jìjiào la.',
    },
  ],
  question: '如果你发现室友私自用了你的东西，你会直接说出来，还是先忍着观察几天？在合租生活里，"算得清"和"不计较"的边界在哪里？',
  questionEn: 'If you found a housemate using your things without asking, would you speak up or wait and watch? Where is the line between being clear-eyed and being petty?',
  source: {
    label: '真实经历改编（示例）',
    note: '这是内置的演示示例，改编自一段投稿式素材，人名均为化名；它并不是根据你刚才的输入生成的。',
    facts:
      '确定：粉底液消耗很快；室友后来承认用过，并解释"以为是公共的"。不确定：室友到底是真误会，还是明知故用——故事只能呈现当事人小美的猜测，所以旁白用了"据说""半开玩笑"这样的说法。',
    disclaimer: '本故事为语言学习改编，人物均为化名，不指涉任何真实个人。',
  },
};

// ---------- Demo partner replies ----------
const DEMO_REPLIES = [
  {
    reaction: '哈哈，这个瓜我吃到了！说实话，换我我也得懵一下。',
    followUp: '那你觉得故事里那个人应该直接挑明，还是先装不知道、再观察几天？',
    suggestion: {
      heard: '我觉得她很生气',
      natural: '她这波真的挺让人无语的',
      note: '“无语”是年轻人表达“没话可说/很无奈”的高频词，比“很生气”更有画面感。',
    },
  },
  {
    reaction: '嗯嗯，我懂你的意思，这事确实挺微妙的。',
    followUp: '要是发生在你自己身上，你会当着大家的面说，还是私聊？为什么？',
    suggestion: {
      heard: '我认为这不是好行为',
      natural: '我觉得这事儿办得不太地道',
      note: '口语里常用“地道/不上道”来评价人做事够不够意思，比“好行为”自然得多。',
    },
  },
  {
    reaction: '哇，这个角度我还真没想到，有点意思！',
    followUp: '那你猜猜，故事里那个人接下来会怎么做？给个预测呗。',
    suggestion: {
      heard: '我同意你的意见',
      natural: '我也这么觉得，太真实了',
      note: '“太真实了”表示强烈共鸣，聊八卦的时候特别好用。',
    },
  },
  {
    reaction: '哈哈哈，你这么一说我就明白了。',
    followUp: '话说回来，你身边有没有遇到过类似的事？后来怎么解决的？',
    suggestion: {
      heard: '这个事情很复杂',
      natural: '这事儿有点复杂，一两句说不清',
      note: '口语里“这事儿”比“这个事情”更自然，加上“一两句说不清”特别有聊天感。',
    },
  },
];

let demoCallCount = 0;

function storyFor(mode /* , input — intentionally unused */) {
  const base = mode === 'real' ? DEMO_REAL : DEMO_FICTION;
  const story = JSON.parse(JSON.stringify(base));
  story.demo = true;
  story.demoNote = DEMO_NOTE;
  return story;
}

function partnerReply(/* story, message — intentionally unused */) {
  const reply = JSON.parse(JSON.stringify(DEMO_REPLIES[demoCallCount % DEMO_REPLIES.length]));
  demoCallCount++;
  return { ...reply, demo: true };
}

module.exports = { storyFor, partnerReply, DEMO_NOTE };
