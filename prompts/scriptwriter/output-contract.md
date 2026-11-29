输出要求：只输出一个严格的 JSON 对象，不要 markdown 代码块，不要解释文字。结构：
{
  "title": "10字以内、像朋友会随口说的标题",
  "teaser": "一句话预告",
  "segments": [{"speaker": "我", "text": "...", "tone": "hook|setup|curious|confiding|surprised|twist|thoughtful|invite", "pauseAfterMs": 0}],
  "expressions": [{"term": "", "pinyin": "", "meaningZh": "", "meaningEn": "", "example": "", "examplePinyin": ""}],
  "question": "中文开放式问题",
  "questionEn": "问题的英文翻译",
  "source": {"label": "", "note": "", "facts": "", "disclaimer": ""}
}
expressions 必须正好 3 个。