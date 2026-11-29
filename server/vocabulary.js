'use strict';

// Original, app-curated conversation expressions. Definitions and examples
// were written for this project; no textbook passages or exercises are used.
const CURATED_EXPRESSIONS = [
  { term: '说不过去', pinyin: 'shuō bu guò qù', meaningZh: '不合情理，难以接受', meaningEn: 'hard to justify', example: '大家都帮忙了，他一句谢谢都没有，真有点说不过去。', examplePinyin: 'dàjiā dōu bāngmáng le, tā yí jù xièxie dōu méiyǒu, zhēn yǒudiǎn shuō bu guò qù.' },
  { term: '留一手', pinyin: 'liú yì shǒu', meaningZh: '没有把全部本事或信息拿出来', meaningEn: 'to hold something back', example: '他做饭还留了一手，最后才端出拿手菜。', examplePinyin: 'tā zuòfàn hái liú le yì shǒu, zuìhòu cái duān chū náshǒu cài.' },
  { term: '下不来台', pinyin: 'xià bu lái tái', meaningZh: '处境尴尬，很难收场', meaningEn: 'to be left embarrassed', example: '你当着大家这么问，他肯定下不来台。', examplePinyin: 'nǐ dāngzhe dàjiā zhème wèn, tā kěndìng xià bu lái tái.' },
  { term: '拐弯抹角', pinyin: 'guǎi wān mò jiǎo', meaningZh: '不直接说，绕着弯表达', meaningEn: 'to beat around the bush', example: '有意见就直说，别拐弯抹角的。', examplePinyin: 'yǒu yìjiàn jiù zhíshuō, bié guǎiwānmòjiǎo de.' },
  { term: '心里有数', pinyin: 'xīnli yǒu shù', meaningZh: '对情况已经了解，有把握', meaningEn: 'to know what is going on', example: '你不用提醒我，时间够不够我心里有数。', examplePinyin: 'nǐ búyòng tíxǐng wǒ, shíjiān gòu bu gòu wǒ xīnli yǒu shù.' },
  { term: '打圆场', pinyin: 'dǎ yuán chǎng', meaningZh: '缓和尴尬，让场面好收拾', meaningEn: 'to smooth things over', example: '气氛突然冷下来，她赶紧讲了个笑话打圆场。', examplePinyin: 'qìfēn tūrán lěng xiàlai, tā gǎnjǐn jiǎng le ge xiàohuà dǎ yuánchǎng.' },
  { term: '不太地道', pinyin: 'bú tài dì dao', meaningZh: '做事不够厚道、不够公平', meaningEn: 'not quite fair or decent', example: '临时把活儿全推给新人，这么做不太地道。', examplePinyin: 'línshí bǎ huór quán tuī gěi xīnrén, zhème zuò bú tài dìdao.' },
  { term: '话说回来', pinyin: 'huà shuō huílai', meaningZh: '把话题转回另一面继续说', meaningEn: 'that said; then again', example: '这家店是有点远，话说回来，味道确实值得。', examplePinyin: 'zhè jiā diàn shì yǒudiǎn yuǎn, huà shuō huílai, wèidào quèshí zhíde.' },
];

const BY_TERM = new Map(CURATED_EXPRESSIONS.map((item) => [item.term, item]));

function selectCuratedExpressions(raw) {
  if (!Array.isArray(raw)) return [];
  const unique = [];
  for (const value of raw) {
    const item = BY_TERM.get(String(value || '').trim());
    if (item && !unique.some((entry) => entry.term === item.term)) unique.push(item);
  }
  return unique.slice(0, 5);
}

function detectUsedExpressions(message, expressions) {
  const text = String(message || '');
  return (expressions || [])
    .map((item) => (typeof item === 'string' ? item : item && item.term))
    .filter((term) => term && text.includes(term));
}

module.exports = { CURATED_EXPRESSIONS, selectCuratedExpressions, detectUsedExpressions };
