# Three original sample episodes

These are **original content specimens** for the spec in `docs/content-and-learning-design.md`: three different moods, each with a complete story object using the repository's existing fields and a specimen five-turn conversation with the discussion partner. They are not demo-mode fixtures (`server/demo/content.js` is unchanged) and are not derived from any book passage. A five-turn conversation means five learner turns, each followed by one partner reply in the three-part `reaction / followUp / suggestion` shape.

Moods: **A — warm and amused**, **B — awkward and prickly**, **C — wry and playful (built from a vocabulary set; see §4 of the spec)**.

---

## Episode A · 我妈连发三条语音 (warm / amused)

Why it works: the hook is tiny and recognisable; the revealing detail (forty seconds of voice notes that turn out to be about *bedtime*, not water) changes how the listener judges the mother; the ending asks for the learner's own habit, not a plot prediction.

```json
{
  "title": "我妈连发三条语音",
  "teaser": "我加班到十一点，我妈在家庭群转了我的照片，然后发来一串语音。",
  "segments": [
    { "speaker": "我", "text": "我跟你讲个我家的瓜，特别小，可是我越想越觉得有意思。尤其那三条语音，我听了两遍才听明白。", "tone": "hook", "pauseAfterMs": 400 },
    { "speaker": "我", "text": "我妈前阵子进了家庭群，学会的第一件事就是转我朋友圈。那天我加班到十一点，拍了张电脑屏幕，她就转了，还配一句：我儿子真棒。其实那张照片挺丑的。", "tone": "setup", "pauseAfterMs": 300 },
    { "speaker": "我", "text": "我点开一看，那张照片上全是代码，别人根本看不懂。她倒好，一句没问累不累，先给我发了一长串语音，还是连着三条。", "tone": "curious", "pauseAfterMs": 600 },
    { "speaker": "我", "text": "我顺手转成文字，四十多秒里翻来覆去就一句：多喝水，别熬太晚。我爸还在底下回了个收到，她又追了三条，说水要晾一晾再喝。", "tone": "confiding", "pauseAfterMs": 700 },
    { "speaker": "我", "text": "我说知道了，她还是天天发。后来我才反应过来，她其实不是怕我缺水，是想探探我那天到底几点睡的。问不出口，就拐个弯催两句。那语气跟平时一模一样。", "tone": "thoughtful", "pauseAfterMs": 400 },
    { "speaker": "我", "text": "我到现在也没想好怎么回。你要是爸妈这么天天催，是会回一句别操心了，还是干脆打个电话，陪他们聊十分钟？", "tone": "invite", "pauseAfterMs": 0 }
  ],
  "expressions": [
    {
      "term": "催",
      "pinyin": "cuī",
      "meaningZh": "一遍遍提醒别人赶紧做某件事",
      "meaningEn": "to urge; to nag someone into doing something",
      "example": "别催了，我马上出门。",
      "examplePinyin": "bié cuī le, wǒ mǎshàng chūmén."
    },
    {
      "term": "翻来覆去",
      "pinyin": "fān lái fù qù",
      "meaningZh": "来回重复很多遍，也可以指躺来躺去睡不着",
      "meaningEn": "over and over; tossing and turning",
      "example": "他翻来覆去就那几句话，听得我都背下来了。",
      "examplePinyin": "tā fānlái-fùqù jiù nà jǐ jù huà, tīng de wǒ dōu bèi xiàlái le."
    },
    {
      "term": "顺手",
      "pinyin": "shùn shǒu",
      "meaningZh": "顺便、随手就做了，不觉得费事",
      "meaningEn": "casually; while one is at it",
      "example": "你顺手把门带上，外面风挺大的。",
      "examplePinyin": "nǐ shùnshǒu bǎ mén dài shàng, wàimiàn fēng tǐng dà de."
    }
  ],
  "question": "爸妈用拐弯的方式关心你的时候，你会直接说别操心了，还是抽空打个电话聊聊？",
  "questionEn": "When your parents show care indirectly, do you tell them not to worry, or call them for a real chat?",
  "source": {
    "label": "虚构故事",
    "note": "本故事由 AI 原创编写，人物与情节均为虚构，如有雷同纯属巧合。",
    "facts": "",
    "disclaimer": "虚构故事仅供语言学习使用。"
  }
}
```

### Specimen five-turn conversation

1. **Learner:** 我觉得她妈妈不是催喝水，是想知道她几点睡。
   **Partner:** reaction「你这句说到点子上了——真怕缺水，发个表情包就够了。」followUp「你爸妈也会这样拐着弯问你吗？」suggestion { heard:「不是催喝水，是想知道她几点睡」, natural:「她哪是催水啊，就是想探探我几点睡」, note:「「哪是……啊，就是……」是聊八卦时特别顺口的纠正说法，比「不是……而是……」更像说话。」 }
2. **Learner:** 会吧，我妈也这样，每次都问我吃了吗。
   **Partner:** reaction「哈，问吃了没，其实是在问你今天过得怎么样。」followUp「那一般你怎么回她？敷衍一句还是多说两句？」suggestion { heard:「每次都问我吃了吗」, natural:「每次都问我吃了没」, note:「「吃了没」比「吃了吗」更接近日常口语，这类固定问候常用「没」结尾。」 }
3. **Learner:** 我一般就回吃了，其实有时候根本没吃。
   **Partner:** reaction「哈哈，这个回答太真实了，我也这么干过。」followUp「那她要是知道你没吃，会念叨你还是直接转红包？」suggestion { heard:「其实有时候根本没吃」, natural:「其实有时候压根儿没吃」, note:「「压根儿」就是「根本」，带点自嘲口气，说自己小毛病时特别自然。」 }
4. **Learner:** 她会直接打电话过来，边说边念叨。
   **Partner:** reaction「那可躲不过去了，电话一响就知道要被数落了。」followUp「你一般接起来是老实交代，还是先糊弄过去？」suggestion { heard:「边说边念叨」, natural:「一边说一边念叨」, note:「口语里「一边……一边……」比「边……边……」稍微完整一点，讲事情更清楚。」 }
5. **Learner:** 我觉得还是直说吧，反正念叨完她也就放心了。
   **Partner:** reaction「也是，你肯接电话，她其实就踏实了。」followUp「那下次她连发三条语音，你会挑一条回，还是一条一条听？」suggestion { heard:「念叨完她也就放心了」, natural:「让她念叨两句，她心里就踏实了」, note:「「念叨两句」「心里踏实」都很生活化，比「放心了」更有画面。」 }

---

## Episode B · 门口那张纸条 (awkward / prickly)

Why it works: the detail is a physical object anyone can picture, and its reverse side complicates the obvious reading. Nobody is proven innocent or guilty, so the listener has to take a position.

```json
{
  "title": "门口那张纸条",
  "teaser": "公共门上多了张纸条：十点以后，请小声一点。我朋友第一反应是——说我呢？",
  "segments": [
    { "speaker": "我", "text": "我朋友昨晚回租房，刚开门就愣住了——门上贴了张纸条，还是用透明胶粘的。", "tone": "hook", "pauseAfterMs": 400 },
    { "speaker": "我", "text": "纸条就一行字：十点以后，请小声一点。她那阵子赶项目，天天十一点多才回来，进门还得开免提打电话。字写得挺客气，末尾还画了个笑脸。", "tone": "setup", "pauseAfterMs": 300 },
    { "speaker": "我", "text": "她第一反应是对号入座：这不摆明了说我吗？可她没当面问，就憋着，连在群里打好的一行字都删了。她盯着那张纸条看了好几遍，越看越不自在。", "tone": "curious", "pauseAfterMs": 600 },
    { "speaker": "我", "text": "过了两天她才知道，纸条是另一个室友贴的。那室友晚上上网课，实在受不了楼上的动静，贴之前还特意问了另外两个人，都说没关系。", "tone": "confiding", "pauseAfterMs": 500 },
    { "speaker": "我", "text": "更巧的是，纸条背面是一张烤肉店收据，日期是上周六团建那晚。贴纸条那位，其实也一起闹到半夜。她一下不知道该生气还是该笑。", "tone": "twist", "pauseAfterMs": 500 },
    { "speaker": "我", "text": "她有点不好意思，想说那晚我也有份，又怕一开口就像在给自己找台阶。最后她只回了一句：以后我小声点。", "tone": "thoughtful", "pauseAfterMs": 400 },
    { "speaker": "我", "text": "这事儿到现在还没下文。换你看到那张纸条，会直接问一句是说我们吗，还是装没看见、晚上小声点算了？", "tone": "invite", "pauseAfterMs": 0 }
  ],
  "expressions": [
    {
      "term": "对号入座",
      "pinyin": "duì hào rù zuò",
      "meaningZh": "把别人说的话自动当成是在说自己",
      "meaningEn": "to take something personally; to fit oneself into the description",
      "example": "我本来在说别人迟到，他一听就对号入座了。",
      "examplePinyin": "wǒ běnlái zài shuō biérén chídào, tā yī tīng jiù duìhào-rùzuò le."
    },
    {
      "term": "憋着",
      "pinyin": "biē zhe",
      "meaningZh": "有话不说，一直压在心里",
      "meaningEn": "to bottle something up; to hold back from saying it",
      "example": "有意见就直说，别憋着不说，最后反而更难受。",
      "examplePinyin": "yǒu yìjiàn jiù zhí shuō, bié biē zhe bù shuō, zuìhòu fǎn'ér gèng nánshòu."
    },
    {
      "term": "台阶",
      "pinyin": "tái jiē",
      "meaningZh": "比喻让彼此下得来台的说法或机会，常说「找台阶」「给个台阶」",
      "meaningEn": "a way out of embarrassment; an excuse that lets someone save face",
      "example": "她明明想道歉，又拉不下脸，只好借着送咖啡给自己找个台阶。",
      "examplePinyin": "tā míngmíng xiǎng dàoqiàn, yòu lā bù xià liǎn, zhǐhǎo jiè zhe sòng kāfēi gěi zìjǐ zhǎo gè táijiē."
    }
  ],
  "question": "如果你是那个室友，会在群里直接问清楚，还是像我朋友那样先憋着？为什么？",
  "questionEn": "If you were that roommate, would you ask openly in the group chat or hold back like my friend? Why?",
  "source": {
    "label": "虚构故事",
    "note": "本故事由 AI 原创编写，人物与情节均为虚构，如有雷同纯属巧合。",
    "facts": "",
    "disclaimer": "虚构故事仅供语言学习使用。"
  }
}
```

### Specimen five-turn conversation

1. **Learner:** 我觉得贴纸条没问题，但有话不能好好说吗？
   **Partner:** reaction「对，纸条最堵人的地方就是没法回嘴。」followUp「要是你室友贴给你，你会当面问还是微信上问？」suggestion { heard:「有话不能好好说吗」, natural:「有话直说不行吗，非要贴个纸条」, note:「「有话直说」比「好好说」更像口语里要求对方别绕弯的说法。」 }
2. **Learner:** 我肯定当面问，不然憋着太难受了。
   **Partner:** reaction「我也是，当面问至少能看到表情，省得自己瞎猜。」followUp「那你开口第一句会怎么说？先问是不是说自己？」suggestion { heard:「不然憋着太难受了」, natural:「不然一直憋着，太难受了」, note:「加个「一直」把时间拉长，抱怨的语气更到位。」 }
3. **Learner:** 我会说，那张纸条是不是给我贴的。
   **Partner:** reaction「够直接，不过这么说对方大概会先愣一下。」followUp「要是对方说不是，你信吗？」suggestion { heard:「那张纸条是不是给我贴的」, natural:「那张纸条是贴给我的吗」, note:「「是贴给我的吗」更短，语气也比「是不是给我贴的」自然。」 }
4. **Learner:** 我会信，要是她否认就算了，反正晚上小声点也不难。
   **Partner:** reaction「你这脾气挺好，不过心里大概还是会记一笔。」followUp「那如果过两天发现真是她贴的，你会再说一次吗？」suggestion { heard:「反正晚上小声点也不难」, natural:「再说了，晚上小声点也不费劲」, note:「「不费劲」比「不难」更口语，带一点「我做得到」的轻松口气。」 }
5. **Learner:** 会吧，不过我会先给自己找个台阶，说误会了。
   **Partner:** reaction「哈哈，先给自己铺好台阶再认错，太真实了。」followUp「你觉得朋友之间，找台阶算成熟还是算较劲？」suggestion { heard:「先给自己找个台阶」, natural:「先给自己搭个台阶下」, note:「「搭个台阶下」是固定说法，比「找个台阶」更像聊天用的版本。」 }

---

## Episode C · 会议纪要写成了诗 (wry / playful)

Vocabulary provenance: this episode was built from an illustrative selected set `即兴 / 圆场 / 拿得出手`, treated as a **word list only** (see §4 of the spec). No book passage or example sentence was reused; all three example sentences below are in contexts unrelated to the story.

```json
{
  "title": "会议纪要写成了诗",
  "teaser": "实习生把会议纪要写成了一首诗，老板转给了客户，客户回了两个字：有才。",
  "segments": [
    { "speaker": "我", "text": "这个瓜是我同事讲给我听的，我听完笑了半天。尤其是客户那两个字的回复，我到现在都记得。", "tone": "hook", "pauseAfterMs": 400 },
    { "speaker": "我", "text": "他们组新来了个实习生，第一次做会议纪要。那天开会讨论客户延期，她可能听得太认真，写出来像首诗。她大概想写得正式一点，越写越像在写诗。", "tone": "setup", "pauseAfterMs": 300 },
    { "speaker": "我", "text": "开头一句是：窗外的雨停了，方案还得再等一周。同事以为她开玩笑，往下一拉，后面还有三行，每行都押韵。最后一行还写了句，等雨停了我们再谈。", "tone": "curious", "pauseAfterMs": 600 },
    { "speaker": "我", "text": "她本来想先发给同桌看看，手一快，直接发进了项目大群。群里安静了大概两分钟，谁也没敢先说话。有人回了个问号，又立刻撤回了。", "tone": "confiding", "pauseAfterMs": 500 },
    { "speaker": "我", "text": "没想到老板不但没批评，还在会上念了一遍，转头把那段转给了客户。客户回了两个字：有才。这下更没人敢说话了。", "tone": "twist", "pauseAfterMs": 500 },
    { "speaker": "我", "text": "可麻烦在于，那句还得再等一周，正好是客户最怕听的。全组现在都在替她圆场，说这叫即兴创作，还挺拿得出手的。", "tone": "surprised", "pauseAfterMs": 400 },
    { "speaker": "我", "text": "她自己到现在也没表态。你说她是运气好，还是闯了祸？要是你，会站出来说那句是我瞎写的，还是就这么混过去？", "tone": "invite", "pauseAfterMs": 0 }
  ],
  "expressions": [
    {
      "term": "即兴",
      "pinyin": "jí xìng",
      "meaningZh": "事先没准备，当场就做出来",
      "meaningEn": "improvised; done on the spot",
      "example": "他没准备稿子，即兴讲了两分钟，反倒比背稿自然。",
      "examplePinyin": "tā méi zhǔnbèi gǎozi, jíxìng jiǎng le liǎng fēnzhōng, fǎn'ér bǐ bèi gǎo zìrán."
    },
    {
      "term": "圆场",
      "pinyin": "yuán chǎng",
      "meaningZh": "场面尴尬时，出面说几句让大家都下得来台",
      "meaningEn": "to smooth things over in an awkward moment",
      "example": "气氛有点僵，我赶紧说了句玩笑话圆场。",
      "examplePinyin": "qìfēn yǒudiǎn jiāng, wǒ gǎnjǐn shuō le jù wánxiàohuà yuánchǎng."
    },
    {
      "term": "拿得出手",
      "pinyin": "ná de chū shǒu",
      "meaningZh": "东西够好，可以放心给别人看",
      "meaningEn": "presentable; good enough to show others",
      "example": "这版PPT终于拿得出手了，可以给客户看了。",
      "examplePinyin": "zhè bǎn PPT zhōngyú ná de chū shǒu le, kěyǐ gěi kèhù kàn le."
    }
  ],
  "question": "同事替她圆场，算帮了她还是坑了她？要是你，会承认那句是自己随口写的吗？",
  "questionEn": "Did the team's cover-up help her or hurt her? Would you admit you wrote that line off the cuff?",
  "source": {
    "label": "虚构故事",
    "note": "本故事由 AI 原创编写，人物与情节均为虚构，如有雷同纯属巧合。",
    "facts": "",
    "disclaimer": "虚构故事仅供语言学习使用。"
  }
}
```

### Specimen five-turn conversation

1. **Learner:** 我觉得老板挺会玩的，换成别的公司早骂她了。
   **Partner:** reaction「真的，老板那一念，反而把尴尬全接过去了。」followUp「那你觉得客户回有才，是真夸还是客气？」suggestion { heard:「换成别的公司早骂她了」, natural:「换别的公司，早挨骂了」, note:「「早挨骂了」更口语，也把重点放回当事人身上。」 }
2. **Learner:** 应该是客气吧，客户哪会真喜欢延期。
   **Partner:** reaction「也是，延期谁听了都开心不起来。」followUp「那要是你，会主动跟客户解释那句是随口写的吗？」suggestion { heard:「客户哪会真喜欢延期」, natural:「客户哪会因为延期高兴啊」, note:「「哪会……啊」是口语里否定别人说法的常用句式，比「不会喜欢」更有态度。」 }
3. **Learner:** 我可能不会说，说了反而显得我们不专业。
   **Partner:** reaction「懂，你自己扛下来，客户那边反而好交代。」followUp「那组内呢？你会跟实习生说她这次其实干得不错吗？」suggestion { heard:「说了反而显得我们不专业」, natural:「一说反倒显得我们不太专业」, note:「「反倒」口语里比「反而」更常用，「不太专业」也比「不专业」委婉。」 }
4. **Learner:** 会说啊，她写得确实有才，我们还让她润色了一下。
   **Partner:** reaction「这就有意思了——润色完还像诗，那她是真有才。」followUp「那你觉得这算即兴创作，还是算将错就错？」suggestion { heard:「她写得确实有才」, natural:「她这文笔是真有两下子」, note:「「有两下子」是很口语的夸人说法，比「有才」更像朋友之间的语气。」 }
5. **Learner:** 我觉得算将错就错吧，不过结果还行，大家都记住了。
   **Partner:** reaction「可不是嘛，这下连客户都记住他们组了。」followUp「那下次轮到你写纪要，你会写得这么有个性吗？」suggestion { heard:「不过结果还行」, natural:「不过这结果还真不赖」, note:「「不赖」是口语里「不错」的说法，带点意外的满意。」 }
