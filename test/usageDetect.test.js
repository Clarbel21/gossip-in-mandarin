'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { detect } = require('../server/agents/usageDetect');

const cases = [
  ['套近乎', '他想套近乎。', true],
  ['套近乎', '我先套个近乎再问。', true],
  ['套近乎', '要不要去套套近乎？', true],
  ['套近乎', '她去套他的近乎。', true],
  ['套近乎', '她套了一件衣服，差点儿被近乎冰冷的水泼到。', false],
  ['套近乎', '她只说了一个“套”字，跟近乎没关系。', false],
  ['翻脸', '他翻脸了。', true],
  ['翻脸', '他当场翻了脸。', true],
  ['翻脸', '两个人以前翻过脸。', true],
  ['翻脸', '他翻了半天，脸都红了。', false],
  ['翻脸', '他翻了个白眼，脸都红了。', false],
  ['露馅儿', '这下露馅了。', true],
  ['露馅', '差点露馅儿。', true],
  ['露馅儿', '早就露了馅儿。', true],
  ['露馅儿', '他露了个笑脸，馅儿还在盆里。', false],
  ['拿……开刀', '他们想拿Kevin开刀。', true],
  ['拿...开刀', '别拿新来的实习生开刀。', true],
  ['拿……开刀', '别拿，开刀是另一回事。', false],
  ['拿……开刀', '别拿开刀。', false],
  ['拿……开刀', '他拿了书。医生说下周开刀。', false],
  ['沉住气', '先沉住气。', true],
  ['沉住气', '她总算沉住了气。', true],
  ['沉住气', '我差点沉不住气。', false],
  ['沉住气', '我没能沉住气。', true],
  ['沉住气', '我当时没沉住气。', true],
  ['沉住气', '他没沉住气。我会沉住气。', true],
  ['沉不住气', '我差点沉不住气。', true],
  ['沉不住气', '我会先沉住气。', false],
  ['说不定', '说不定是误会。', true],
  ['说不定', '他说了不定。', false],
  ['背锅', '这回又背了个锅。', true],
  ['拆台', '他拆过台。', true],
  ['拆台', '他拆了我的台。', true],
  ['拆台', '我拆了电线，后面是工作台。', false],
  ['a+b', 'ab', false],
  ['', '有字', false],
  ['翻脸', null, false],
];

for (const [term, text, expected] of cases) {
  test(`${term || '(empty)'} in ${JSON.stringify(text)} → ${expected}`, () => {
    assert.equal(detect(text, term), expected);
  });
}
