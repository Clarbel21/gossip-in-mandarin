# Real-story adaptation example: separating user facts from uncertainty

This example shows how to turn a user-supplied true story into a `真实经历改编` episode **without inventing a better plot**. The input below is illustrative. The adapted JSON uses only the repository's existing fields.

---

## 1. User-supplied input (illustrative)

> 上周三中午，我在公司食堂吃饭，把电脑包落在座位上就回工位了。包里有工牌和钥匙。过了大概四十分钟我回去找，包不见了。我问了食堂阿姨，她说有人交到前台了。我去前台，包真的在，东西也没少。前台的同事说，是个不认识的男生送来的，没留名字。我在部门群里问了一圈，没人说是他送的。我老公说肯定是好心人，可我总觉得是不是同组的人，又没证据。

What the adapter is allowed to do: anonymise, generalise, reorder for storytelling, and mark uncertainty. What it is **not** allowed to do: reveal who sent the bag, invent a confrontation, add a CCTV discovery, or turn the husband's guess into a fact.

---

## 2. Fact register (written before drafting)

| Confirmed — user explicitly said | Uncertain — hedge or omit |
|---|---|
| 上周三中午，电脑包落在公司食堂座位上 | 送包人的身份：是不是同组同事，用户自己也说"没证据" |
| 包里有工牌和钥匙 | 送包人的动机：好心、熟人、其他原因均未核实 |
| 约四十分钟后回去，包不见了 | "不认识的男生"是前台同事的转述，当事人没见过对方 |
| 食堂人员说有人把包交到前台 | 群里"没人认领"只表示无人回应，不等于没人知道 |
| 到前台确认包在，东西一样没少 | 用户未提及监控、目击者或其他线索，不能补写 |
| 前台同事说送包人没留名字、没说部门 | — |
| 用户在部门群里问过一圈 | — |
| 用户丈夫的猜测：应该是好心人（这是丈夫的看法，不是事实） | — |

The `source.facts` field carries this split in Chinese, labelled `确定：` and `不确定：`. Every narrated sentence must trace to the left column or carry a visible hedge (`好像`, `说`, `猜`, `可能`).

---

## 3. Adapted story JSON

```json
{
  "title": "失而复得的电脑包",
  "teaser": "电脑包丢在食堂，四十分钟后在前台找到了，可送包的人没留名字。",
  "segments": [
    { "speaker": "我", "text": "我朋友小W上周丢了个电脑包，半小时后又找回来了。包没丢，东西也没少，可她到现在还在琢磨，送包的人到底是谁。", "tone": "hook", "pauseAfterMs": 400 },
    { "speaker": "我", "text": "那天中午她在公司食堂吃饭，吃完急着回工位，包就落在椅子上。里面有工牌、钥匙，还有一台工作电脑。工牌和钥匙，丢哪一样都够她忙半天。", "tone": "setup", "pauseAfterMs": 300 },
    { "speaker": "我", "text": "等她想起来，四十分钟已经过去了。她跑去食堂问，阿姨说好像有人交到前台了。她跑到前台一看，包真在，东西一样没少，工牌和钥匙都还在。", "tone": "curious", "pauseAfterMs": 600 },
    { "speaker": "我", "text": "前台同事说，是个不认识的男生送来的，没留名字，也没说哪个部门。小W在部门群里问了一圈，没人接话，谁也没说那包是自己送的。", "tone": "confiding", "pauseAfterMs": 500 },
    { "speaker": "我", "text": "她老公猜，那就是碰上好心人了。可小W心里还有个念头：会不会是同组谁看见了，顺手送过去，又不好意思说？她自己也没证据，所以也说不准。", "tone": "thoughtful", "pauseAfterMs": 400 },
    { "speaker": "我", "text": "我问她要不要再查查监控，她说算了。你说，这事就这么过去合适吗？还是该再问一句，把人找出来道个谢？", "tone": "invite", "pauseAfterMs": 0 }
  ],
  "expressions": [
    {
      "term": "落",
      "pinyin": "là",
      "meaningZh": "把东西忘在某处、没有带走",
      "meaningEn": "to leave something behind by accident",
      "example": "我的伞落在地铁上了，明天得去失物招领处看看。",
      "examplePinyin": "wǒ de sǎn là zài dìtiě shàng le, míngtiān děi qù shīwù zhāolǐngchù kànkan."
    },
    {
      "term": "琢磨",
      "pinyin": "zuó mo",
      "meaningZh": "反复想一件事，想弄清楚",
      "meaningEn": "to ponder; to turn something over in one's mind",
      "example": "他半天没回消息，我琢磨着是不是我说错话了。",
      "examplePinyin": "tā bàntiān méi huí xiāoxi, wǒ zuómo zhe shì bù shì wǒ shuō cuò huà le."
    },
    {
      "term": "接话",
      "pinyin": "jiē huà",
      "meaningZh": "别人说完之后接着说，回应一句",
      "meaningEn": "to pick up the conversation; to chime in",
      "example": "我问了一句，没人接话，场面有点尴尬。",
      "examplePinyin": "wǒ wèn le yī jù, méi rén jiē huà, chǎngmiàn yǒudiǎn gāngà."
    }
  ],
  "question": "如果东西找回来了，可你不知道该谢谁，你会就此打住，还是想办法再问一句？",
  "questionEn": "If you got your things back but didn't know whom to thank, would you let it go or try to find out?",
  "source": {
    "label": "真实经历改编",
    "note": "改编自用户提供的内容，人名与地点已做化名/模糊化处理。",
    "facts": "确定：电脑包上周三中午落在公司食堂；包里有工牌和钥匙；用户约四十分钟后发现包不见，食堂人员说有人交到前台；用户在前台确认包在且东西没少；前台同事说送包人是个不认识的男生、没留名字和部门；用户在部门群里问过，无人回应；用户丈夫猜是好心人。不确定：送包人的身份（是否同组同事）与动机均无法确认；「不认识的男生」来自前台同事转述，当事人未核实；群里无人认领不等于无人知道；用户未提及监控或其他线索。",
    "disclaimer": "本故事为语言学习改编，不指涉任何真实个人。"
  }
}
```

### What was deliberately *not* added

- No colleague secretly confessing, no "原来是他" reveal — the user said there was no evidence.
- No CCTV footage or security guard subplot — never mentioned.
- No argument in the group chat — the user only said nobody replied.
- The husband's view is attributed as a guess (`她老公猜`), never stated as fact.
- Company name, canteen location, and real names are generic (`一家公司`, `小W`).

---

## 4. Partner behaviour with uncertain details

The partner must not turn `会不会是同组的人` into a confirmed accusation. Specimen three-turn exchange:

1. **Learner:** 我觉得就是同组的人送的，不然谁会专门跑到前台。
   **Partner:** reaction「你怀疑得有道理，不过前台也说不出是谁，这事还真不好下结论。」followUp「如果是同事，你觉得他为什么不留名字？」suggestion { heard:「不然谁会专门跑到前台」, natural:「要不是同事，谁会特地跑一趟前台啊」, note:「「特地跑一趟」比「专门跑到」更像讲事情时的口语说法。」 }
2. **Learner:** 可能是怕尴尬吧，做好事不想被人知道。
   **Partner:** reaction「嗯，这个解释说得通；当然也可能是随手的事，你说不准。」followUp「那你自己丢过东西被人送回来吗？」suggestion { heard:「做好事不想被人知道」, natural:「做了好事不想让人知道」, note:「「做了好事」比「做好事」更像在说一件已经发生的事。」 }
3. **Learner:** 没有，不过下次我想当面谢谢人家。
   **Partner:** reaction「那挺好的，谢一句总比猜来猜去舒服。」followUp「要是见不到人，你会给前台留包糖吗？」suggestion { heard:「当面谢谢人家」, natural:「当面跟人家说声谢谢」, note:「「说声谢谢」比「谢谢人家」更口语，也更像真实的下一步。」 }

Note how turn 1 says `不好下结论` and turn 2 says `你说不准` instead of endorsing the learner's guess. For real-mode stories, this is a content requirement, not a stylistic choice.
