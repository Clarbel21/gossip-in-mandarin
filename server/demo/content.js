'use strict';

// Canned content used ONLY when no LLM key is configured.
// Rule: demo output is always loudly labelled and is never presented as
// something generated from the user's input.
//
// The three sample episodes below are hand-written in the "friend telling you
// the news" style with per-segment performance directions (tone + pauses),
// matching the scriptwriter prompt used when a real LLM key is configured.

const DEMO_NOTE =
  '演示内容：这是内置示例，与你的输入无关。配置 AI 密钥后即可根据你的话题生成故事。';

// ---------- Episode 1 · 真实经历改编（示例） ----------
const EP_REAL_MAKEUP = {
  title: '化妆品怎么越用越快',
  teaser: '我朋友的粉底液，一个月见底。可她只用过两次。',
  segments: [
    { speaker: '我', tone: 'hook', text: '来，坐，我跟你讲个我朋友的事儿。', pauseAfterMs: 400 },
    { speaker: '我', tone: 'setup', text: '小美跟两个女生合租，关系一直不错。上个月她发现，新买的粉底液明明只用过两次，一个月就见底了。', pauseAfterMs: 300 },
    { speaker: '我', tone: 'curious', text: '她第一反应是：是我记错了，还是有人动了它？', pauseAfterMs: 600 },
    { speaker: '我', tone: 'confiding', text: '她没翻脸，就在瓶子上偷偷做了个小记号。结果你猜怎么着？', pauseAfterMs: 700 },
    { speaker: '我', tone: 'surprised', text: '几天后，记号不见了，粉底液又少了一截。', pauseAfterMs: 400 },
    { speaker: '我', tone: 'thoughtful', text: '过了几天，室友小C主动来承认，说是以为是公共的，就随便用了。东西不值多少钱，可小美心里还是不太舒服：没经过同意就私自用，说出来吧，怕显得斤斤计较；不说吧，又憋得慌。', pauseAfterMs: 400 },
    { speaker: '我', tone: 'invite', text: '要是你碰到这种事，你会直接说，还是先忍几天看看？', pauseAfterMs: 0 },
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
  question: '合租生活里，"把账算清"和"不计较"的边界在哪儿？你会先说，还是先忍？',
  questionEn: 'Where is the line between being clear-eyed and being petty when living with roommates? Would you speak up first, or wait?',
  source: {
    label: '真实经历改编（示例）',
    note: '这是内置的演示示例，改编自一段投稿式素材，人名均为化名；它并不是根据你刚才的输入生成的。',
    facts:
      '确定：粉底液消耗很快；室友后来承认用过，并解释"以为是公共的"。不确定：室友到底是真误会，还是明知故用——当事人也只能猜，所以故事里没有下结论。',
    disclaimer: '本故事为语言学习改编，人物均为化名，不指涉任何真实个人。',
  },
};

// ---------- Episode 2 · 虚构 ----------
const EP_FICTION_PHOTO = {
  title: '合照里没有她',
  teaser: '团建的合照发到朋友圈，实习生发现，自己站的那块被裁掉了。',
  segments: [
    { speaker: '我', tone: 'hook', text: '我跟你说个事儿，你先听着，别急着下判断。', pauseAfterMs: 400 },
    { speaker: '我', tone: 'setup', text: '上周公司团建，拍了张合照。周一早上，新来的实习生小周刷朋友圈，看到带她的师姐小林发了那张合照，配文是：团队越来越大，一起加油！', pauseAfterMs: 300 },
    { speaker: '我', tone: 'curious', text: '问题来了——照片右边，有一块明显被裁过。裁掉的，正好是小周站的位置。', pauseAfterMs: 600 },
    { speaker: '我', tone: 'confiding', text: '更微妙的是，底下同事全在点赞，说氛围真好。没一个人提小周。', pauseAfterMs: 500 },
    { speaker: '我', tone: 'twist', text: '中午吃饭，有个同事悄悄跟小周说：她之前就抱怨过，带实习生太累，纯属给自己找活儿干。', pauseAfterMs: 500 },
    { speaker: '我', tone: 'thoughtful', text: '下午，照片删了。小林还给她点了杯奶茶，附了句话：照片拍得不好，我重新发一张。', pauseAfterMs: 400 },
    { speaker: '我', tone: 'invite', text: '你说，这是没注意，还是故意的？你要是小周，那条消息回还是不回？', pauseAfterMs: 0 },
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
  question: '你觉得小林是没注意，还是故意的？那张"重新发一张"的消息，你会怎么回？',
  questionEn: 'Was Xiaolin careless or deliberate? How would you reply to her message?',
  source: {
    label: '虚构故事',
    note: '本故事由 AI 原创编写，人物与情节均为虚构，如有雷同纯属巧合。',
    facts: '',
    disclaimer: '虚构故事仅供语言学习使用。',
  },
};

// ---------- Episode 3 · 虚构（AI 话题） ----------
const EP_FICTION_AI = {
  title: '他发的消息，越看越像AI',
  teaser: '相亲认识的男生回复又快又贴心。闺蜜说：这话术，是AI写的吧？',
  segments: [
    { speaker: '我', tone: 'hook', text: '这个瓜有点新鲜，跟AI有关。', pauseAfterMs: 400 },
    { speaker: '我', tone: 'setup', text: '我闺蜜小雨，最近相亲认识一个男生。那人特别会聊：她随口说了句加班辛苦，对方马上回——以后十点以后，我提醒你休息。', pauseAfterMs: 300 },
    { speaker: '我', tone: 'curious', text: '回复永远秒到，永远不重样，贴心到有点不真实。', pauseAfterMs: 500 },
    { speaker: '我', tone: 'confiding', text: '有个细节，她越想越不对：俩人明明没聊过星座，对方突然来一句——你是天蝎座吧？难怪这么有神秘感。可她朋友圈，根本没写过星座。', pauseAfterMs: 600 },
    { speaker: '我', tone: 'twist', text: '她把聊天记录发给一个程序员朋友看。结果你猜怎么着？', pauseAfterMs: 700 },
    { speaker: '我', tone: 'surprised', text: '对方看完就说：这套话术，像AI写的，还是典型的"夸你一句，再反问你一句"的套路。', pauseAfterMs: 400 },
    { speaker: '我', tone: 'thoughtful', text: '小雨就纠结了：要是真用AI，那是不用心，还是社恐只能靠工具？话说回来，现在谁还没让AI润色过几句呢。', pauseAfterMs: 400 },
    { speaker: '我', tone: 'invite', text: '你先说说：相亲靠AI帮聊天，算不算欺骗？', pauseAfterMs: 0 },
  ],
  expressions: [
    {
      term: '话术',
      pinyin: 'huà shù',
      meaningZh: '事先准备好的、像套公式一样的说话套路',
      meaningEn: 'scripted talking points; a canned pitch',
      example: '他这段话术背得可熟了，一听就是准备过的。',
      examplePinyin: 'tā zhè duàn huàshù bèi de kě shú le, yītīng jiùshì zhǔnbèi guò de.',
    },
    {
      term: '秒回',
      pinyin: 'miǎo huí',
      meaningZh: '马上回复消息，快得像只用一秒',
      meaningEn: 'to reply instantly (to a message)',
      example: '他给我秒回，从来不让我等。',
      examplePinyin: 'tā gěi wǒ miǎohuí, cónglái bú ràng wǒ děng.',
    },
    {
      term: '润色',
      pinyin: 'rùn sè',
      meaningZh: '把文字改得更通顺、更好看',
      meaningEn: 'to polish; refine a piece of writing',
      example: '这段话有点生硬，我让AI帮我润色了一下。',
      examplePinyin: 'zhè duàn huà yǒudiǎn shēngyìng, wǒ ràng AI bāng wǒ rùnsè le yíxià.',
    },
  ],
  question: '相亲时用AI帮忙聊天，算不算欺骗？如果对方坦白说"我让AI润色过"，你的感受会变吗？',
  questionEn: 'Is using AI to help you chat on a date deceptive? Would it change how you feel if they admitted to polishing messages with AI?',
  source: {
    label: '虚构故事',
    note: '本故事由 AI 原创编写，人物与情节均为虚构，如有雷同纯属巧合。',
    facts: '',
    disclaimer: '虚构故事仅供语言学习使用。',
  },
};

function withDemoFlag(story) {
  return { ...JSON.parse(JSON.stringify(story)), demo: true, demoNote: DEMO_NOTE };
}

// Fiction episodes rotate so repeated demo runs give variety.
let fictionRotation = 0;

function storyFor(mode /* , input — intentionally unused */) {
  if (mode === 'real') return withDemoFlag(EP_REAL_MAKEUP);
  const fiction = [EP_FICTION_PHOTO, EP_FICTION_AI];
  const story = fiction[fictionRotation % fiction.length];
  fictionRotation++;
  return withDemoFlag(story);
}

// All three sample episodes (for the listening/compare page).
function samples() {
  return [EP_REAL_MAKEUP, EP_FICTION_PHOTO, EP_FICTION_AI].map(withDemoFlag);
}

function partnerReply(/* story, message — intentionally unused */) {
  const reply = JSON.parse(
    JSON.stringify(
      DEMO_REPLIES[partnerReply.callCount % DEMO_REPLIES.length]
    )
  );
  partnerReply.callCount++;
  return { ...reply, demo: true };
}
partnerReply.callCount = 0;

const DEMO_REPLIES = [
  {
    reaction: '哈哈，这个瓜我吃到了！说实话，换我我也得愣一下。',
    followUp: '那你觉得当事人应该直接挑明，还是先装不知道、再观察几天？',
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

module.exports = { storyFor, samples, partnerReply, DEMO_NOTE };
