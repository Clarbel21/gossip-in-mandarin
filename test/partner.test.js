'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { buildPartnerContext, replyWithModel } = require('../server/agents/partner');

const story = {
  title: '纸条到底给谁',
  source: { label: '虚构故事' },
  segments: [
    { text: '室友在冰箱上贴了一张纸条，说有人总拿别人的牛奶。' },
    { text: '小周发现纸条正好贴在自己的那一层。' },
  ],
  expressions: [{ term: '拐弯抹角' }, { term: '下不来台' }, { term: '心里有数' }],
  targetExpressions: [{ term: '拐弯抹角' }, { term: '下不来台' }, { term: '心里有数' }],
  question: '要是你，会当面问还是先装不知道？',
};

test('partner context contains story content, targets, recent dialogue and latest speech', () => {
  const history = Array.from({ length: 14 }, (_, i) => ({
    role: i % 2 ? 'partner' : 'user',
    content: `第${i + 1}条`,
  }));
  const context = buildPartnerContext({
    story,
    history,
    message: '我觉得她太拐弯抹角了。',
    usedExpressions: ['拐弯抹角'],
  });
  assert.deepEqual(context.故事内容, story.segments.map((item) => item.text));
  assert.equal(context.对话记录.length, 12);
  assert.ok(context.对话记录[0].includes('第3条'));
  assert.equal(context.用户最新发言, '我觉得她太拐弯抹角了。');
  assert.deepEqual(context.尚未使用目标表达, ['下不来台', '心里有数']);
});

test('five-turn model conversation receives the story and accumulating recent dialogue', async () => {
  const captured = [];
  const chat = async ({ user }) => {
    const context = JSON.parse(user);
    captured.push(context);
    return {
      reaction: `你提到“${context.用户最新发言.slice(0, 8)}”，纸条这个细节确实关键。`,
      followUp: '如果室友当面否认，你接下来会怎么说？',
      suggestion: {
        heard: context.用户最新发言.slice(0, 4),
        natural: '这事儿我会直接问清楚',
        note: '这样更像口语。',
      },
    };
  };
  const messages = [
    '我觉得她太拐弯抹角了。',
    '我会直接问纸条是不是给我的。',
    '她否认的话，我可能先相信。',
    '不过这样会让她下不来台。',
    '我心里有数以后再观察两天。',
  ];
  const history = [];
  const used = [];
  for (const message of messages) {
    const output = await replyWithModel({ story, history, message, usedExpressions: used, chat });
    used.push(...output.usedExpressions.filter((term) => !used.includes(term)));
    history.push({ role: 'user', content: message });
    history.push({ role: 'partner', content: `${output.reaction} ${output.followUp}` });
  }
  assert.equal(captured.length, 5);
  assert.equal(captured[4].对话记录.length, 8);
  assert.ok(captured.every((context) => context.故事内容[0].includes('冰箱')));
  assert.deepEqual(used, ['拐弯抹角', '下不来台', '心里有数']);
});
