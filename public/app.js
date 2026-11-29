/* 吃瓜学中文 · frontend logic (vanilla JS, no build step)
   All interaction goes through event delegation on `document`, so listeners
   survive any DOM replacement and every control works even if the health
   check is slow or fails. */
'use strict';

// Surface silent failures instead of swallowing them.
window.addEventListener('error', (e) => console.error('[app error]', e.error || e.message));
window.addEventListener('unhandledrejection', (e) => console.error('[app rejection]', e.reason));

// ---------- tiny helpers ----------
const $ = (id) => document.getElementById(id);
const state = {
  mode: null,
  story: null,
  demoMode: true,
  history: [], // [{role:'user'|'partner', content}]
  revealed: false,
  vocabulary: [],
  selectedExpressions: [],
  usedExpressions: [],
};

function show(el, on = true) {
  el.classList.toggle('hidden', !on);
}

let toastTimer = null;
function toast(msg, ms = 2600) {
  const t = $('toast');
  t.textContent = msg;
  show(t, true);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => show(t, false), ms);
}

async function api(path, body) {
  const res = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function showScreen(name) {
  for (const s of ['home', 'input', 'loading', 'story']) {
    show($(`screen-${s}`), s === name);
  }
  show($('homeBtn'), name !== 'home');
  if (name === 'story') window.scrollTo({ top: 0 });
}

// ---------- navigation ----------
function chooseMode(mode) {
  state.mode = mode;
  const real = mode === 'real';
  $('inputTitle').textContent = real ? '🕵️ 讲讲你的瓜' : '🎭 点一个话题';
  $('inputHint').textContent = real
    ? '把你（或听来的）真实经历写下来，AI 会改编成一期小电台——只做改编，标注来源与不确定之处。'
    : '写一个主题或场景，AI 会原创一个有社交两难的故事，让你忍不住想发表看法。';
  show($('privacyCard'), real);
  renderSampleTopics(mode);
  $('topicInput').value = '';
  $('charCount').textContent = '0';
  hideError();
  showScreen('input');
}

// ---------- input screen ----------
const SAMPLE_TOPICS = {
  fiction: [
    '办公室里总有人抢别人的功劳，这次抢到了老板面前',
    '大学室友天天凌晨三点打游戏，全宿舍跟着失眠',
    '朋友借了钱一直不还，还在朋友圈晒新手机',
    '有人把小群里的聊天记录截图，发给了被吐槽的人',
    '相亲对象发来的自我介绍，怀疑是 AI 写的',
  ],
  real: [
    '（示例）合租室友没经过同意，用了我很贵的化妆品',
    '（示例）同事总在会上把我说的想法再讲一遍，像他提的',
    '（示例）帮朋友带了三个月早饭，她一次都没提钱',
  ],
};

function renderSampleTopics(mode) {
  const box = $('sampleTopics');
  box.innerHTML = '';
  const label = document.createElement('span');
  label.className = 'chip-label';
  label.textContent = '没有灵感？点一个先试试：';
  box.appendChild(label);
  for (const t of SAMPLE_TOPICS[mode] || []) {
    const b = document.createElement('button');
    b.className = 'chip-btn';
    b.textContent = t;
    box.appendChild(b);
  }
}

// 一键脱敏：替换常见隐私模式（人名需自查，避免误伤）
function scrub(text) {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[邮箱]')
    .replace(/https?:\/\/\S+/g, '[链接]')
    .replace(/@[\w-]{3,}/g, '[账号]')
    .replace(/1[3-9]\d{9}/g, '[手机号]')
    .replace(/\b\d{6,}\b/g, '[编号]');
}

function showError(msg) {
  const el = $('inputError');
  el.textContent = msg;
  show(el, true);
}
function hideError() {
  show($('inputError'), false);
}

async function generateStory() {
  const input = $('topicInput').value.trim();
  if (input.length < 10) {
    showError('再多写一点吧：至少 10 个字，故事才有瓜可吃 🍉');
    return;
  }
  if (state.selectedExpressions.length < 3 || state.selectedExpressions.length > 5) {
    showError('请选择 3–5 个目标表达');
    return;
  }
  hideError();
  const btn = $('generateBtn');
  btn.disabled = true;
  startLoadingStatus();
  showScreen('loading');
  try {
    const story = await api('/api/stories', {
      mode: state.mode,
      input,
      targetExpressions: state.selectedExpressions,
    });
    state.story = story;
    state.history = [];
    state.usedExpressions = [];
    state.revealed = false;
    renderStory(story);
    showScreen('story');
  } catch (e) {
    showError(`生成失败：${e.message}`);
    showScreen('input');
  } finally {
    stopLoadingStatus();
    btn.disabled = false;
  }
}

// ---------- loading status ----------
const LOAD_LINES = [
  '编剧正在构思瓜田……',
  '给主角起化名中……',
  '挑三个地道表达……',
  '把悬念留在最后一段……',
  '马上就好，瓜已切块 🍉',
];
let loadTimer = null;
function startLoadingStatus() {
  let i = 0;
  $('loadingStatus').textContent = LOAD_LINES[0];
  loadTimer = setInterval(() => {
    i = (i + 1) % LOAD_LINES.length;
    $('loadingStatus').textContent = LOAD_LINES[i];
  }, 2600);
}
function stopLoadingStatus() {
  clearInterval(loadTimer);
}

// ---------- story rendering ----------
function renderStory(story) {
  const badges = $('storyBadges');
  badges.innerHTML = '';
  const addBadge = (text, cls) => {
    const b = document.createElement('span');
    b.className = `badge ${cls}`;
    b.textContent = text;
    badges.appendChild(b);
  };
  const real = story.mode === 'real';
  addBadge(real ? `🕵️ ${story.source.label}` : `🎭 ${story.source.label}`, real ? 'real' : 'fiction');
  addBadge('HSK 4–5', 'hsk');
  if (story.demo) addBadge('演示示例（非按你的输入生成）', 'demo');

  $('storyTitle').textContent = story.title;
  $('storyTeaser').textContent = story.teaser || '';

  const src = $('sourceCard');
  show(src, true);
  src.querySelector('.source-label').textContent = `📌 ${story.source.label}`;
  src.querySelector('.source-note').textContent = story.source.note || '';
  const facts = src.querySelector('.source-facts');
  facts.textContent = story.source.facts || '';
  show(facts, Boolean(story.source.facts));
  src.querySelector('.source-disclaimer').textContent = story.source.disclaimer || '';

  // transcript
  const tr = $('transcript');
  tr.innerHTML = '';
  story.segments.forEach((seg, i) => {
    const div = document.createElement('div');
    div.className = 'seg';
    div.dataset.i = String(i);
    const sp = document.createElement('span');
    sp.className = 'speaker';
    sp.textContent = seg.speaker;
    div.appendChild(sp);
    const tone = TONE_LABELS[seg.tone];
    if (tone) {
      const chip = document.createElement('span');
      chip.className = 'tone-chip';
      const pause = Number(seg.pauseAfterMs) || 0;
      chip.textContent = pause >= 400 ? `${tone} · 停顿` : tone;
      chip.title = `表演提示：${tone}${pause >= 400 ? `，之后停顿 ${pause}ms` : ''}`;
      div.appendChild(chip);
    }
    div.appendChild(document.createTextNode(seg.text));
    tr.appendChild(div);
  });
  tr.classList.add('blurred');
  $('revealBtn').textContent = '先听再看 · 点击显示文字稿';

  // expressions
  const exBox = $('expressions');
  exBox.innerHTML = '';
  story.expressions.forEach((e) => {
    const card = document.createElement('div');
    card.className = 'card expr-card';
    card.innerHTML = `
      <div class="expr-head">
        <span class="expr-term"></span>
        <span class="expr-pinyin"></span>
        <button class="round-btn small expr-speak" title="朗读">🔊</button>
      </div>
      <div class="expr-meaning"></div>
      <div class="expr-example"><div class="ex"></div><div class="py"></div></div>`;
    card.querySelector('.expr-term').textContent = e.term;
    card.querySelector('.expr-pinyin').textContent = e.pinyin;
    card.querySelector('.expr-meaning').textContent = `${e.meaningZh || ''} ${e.meaningEn ? '· ' + e.meaningEn : ''}`;
    card.querySelector('.ex').textContent = e.example;
    card.querySelector('.py').textContent = e.examplePinyin;
    card.querySelector('.expr-speak').dataset.speak = `${e.term}。${e.example}`;
    exBox.appendChild(card);
  });

  $('storyQuestion').textContent = story.question;
  $('storyQuestionEn').textContent = story.questionEn || '';

  // reset chat
  $('chatArea').innerHTML = '';
  $('chatInput').value = '';
  renderTargetReview();
  show($('sttReview'), false);
  appendPartnerFirstTurn(story);
}

function renderVocabularyChoices() {
  const box = $('vocabChoices');
  if (!box) return;
  box.innerHTML = '';
  state.vocabulary.forEach((item) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip-btn vocab-choice';
    button.dataset.term = item.term;
    button.textContent = item.term;
    button.title = `${item.pinyin} · ${item.meaningZh}`;
    button.classList.toggle('selected', state.selectedExpressions.includes(item.term));
    box.appendChild(button);
  });
  $('vocabCount').textContent = `已选 ${state.selectedExpressions.length}/5`;
}

function toggleVocabulary(term) {
  const selected = state.selectedExpressions;
  if (selected.includes(term)) state.selectedExpressions = selected.filter((item) => item !== term);
  else if (selected.length < 5) state.selectedExpressions = [...selected, term];
  else toast('最多选择 5 个目标表达');
  renderVocabularyChoices();
}

function renderTargetReview() {
  const terms = (state.story && state.story.targetExpressions || [])
    .map((item) => typeof item === 'string' ? item : item.term)
    .filter(Boolean);
  show($('targetReview'), terms.length > 0);
  $('targetReviewNote').textContent = state.story && state.story.demo
    ? '演示模式只演示选择与使用记录；配置 AI 后，编剧才会把所选表达写进新故事。'
    : '对话伙伴会围绕尚未使用的表达创造自然的开口机会。';
  const box = $('targetReviewItems');
  box.innerHTML = '';
  terms.forEach((term) => {
    const used = state.usedExpressions.includes(term);
    const row = document.createElement('div');
    row.className = `target-item${used ? ' used' : ''}`;
    row.textContent = `${used ? '✓ 已用' : '○ 待用'} · ${term}`;
    box.appendChild(row);
  });
}

function toggleReveal() {
  state.revealed = !state.revealed;
  $('transcript').classList.toggle('blurred', !state.revealed);
  $('revealBtn').textContent = state.revealed ? '🙈 隐藏文字稿' : '先听再看 · 点击显示文字稿';
}

// ---------- voice player (TTS) ----------
// Preference order: Microsoft neural voices first (Edge ships "Xiaoxiao/Yunxi
// Online (Natural)" — the same family as Microsoft Translator), then other
// natural voices, then generic Chinese voices.
const zhVoicePrefs = [/xiaoxiao/i, /yunxi/i, /yunyang/i, /xiaoyi/i, /natural/i, /online/i, /google.*普通话|普通话/i, /mandarin/i, /chinese/i, /li-mu/i, /huihui/i, /yaoyao/i, /kangkang/i, /tingting|ting-ting/i];

// Curated Microsoft neural voices for server-side synthesis (VOICE_PROVIDER=azure).
const AZURE_VOICES = [
  { v: 'zh-CN-XiaoxiaoNeural', label: '晓晓 · 女声，自然（推荐）' },
  { v: 'zh-CN-YunxiNeural', label: '云希 · 男声，活泼' },
  { v: 'zh-CN-YunyangNeural', label: '云扬 · 男声，新闻播报' },
  { v: 'zh-CN-XiaoyiNeural', label: '晓伊 · 女声，温柔' },
  { v: 'zh-CN-liaoning-XiaobeiNeural', label: '晓北 · 东北口音' },
  { v: 'zh-HK-HiuMaanNeural', label: '曉曼 · 粤语' },
  { v: 'zh-TW-HsiaoChenNeural', label: '曉臻 · 台湾腔' },
];

// Performance-direction chips shown in the transcript.
const TONE_LABELS = {
  hook: '🎬 开场',
  setup: '📖 铺垫',
  curious: '🤔 好奇',
  confiding: '🤫 悄悄话',
  surprised: '😲 惊讶',
  twist: '🌀 转折',
  thoughtful: '💭 琢磨',
  invite: '💬 等你接话',
};

const Tts = {
  voices: [],
  voice: null,
  supported: 'speechSynthesis' in window,
  initVoices() {
    if (!this.supported) return;
    const load = () => {
      this.voices = window.speechSynthesis
        .getVoices()
        .filter((v) => /^zh/i.test(v.lang) || /chinese|mandarin|普通话|中文/i.test(v.name));
      const sel = $('voiceSelect');
      sel.innerHTML = '';
      if (!this.voices.length) {
        $('voiceNote').textContent = '未找到中文语音包，播放可能没有声音（建议用 Edge / Chrome）';
        return;
      }
      // rank: known-natural voices first
      const ranked = [...this.voices].sort((a, b) => this.rank(b) - this.rank(a));
      this.voices = ranked;
      this.voice = this.voices[0];
      ranked.forEach((v, i) => {
        const opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = `${v.name} (${v.lang})`;
        sel.appendChild(opt);
      });
      sel.value = '0';
      $('voiceNote').textContent = `默认选了最自然的：${this.voice.name}（浏览器语音：只有文字和停顿，控制不了情感风格）`;
    };
    load();
    window.speechSynthesis.onvoiceschanged = load;
  },
  rank(v) {
    const i = zhVoicePrefs.findIndex((re) => re.test(v.name));
    return i === -1 ? 0 : zhVoicePrefs.length - i;
  },
  setVoiceByIndex(i) {
    this.voice = this.voices[Number(i)] || this.voices[0];
  },
};

const ServerTts = {
  available: false,
  provider: null,
  voice: AZURE_VOICES[0].v,
  audio: null,
  objectUrl: null,
  settle: null,
  // content: plain string (expressions etc.) or segments [{text, pauseAfterMs}]
  async play(content, rate) {
    this.stop();
    const payload = Array.isArray(content)
      ? { segments: content, useStyle: this.provider === 'azure' }
      : { text: content };
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, speed: rate, voice: this.voice }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || `TTS HTTP ${res.status}`);
    }
    const blob = await res.blob();
    this.objectUrl = URL.createObjectURL(blob);
    this.audio = new Audio(this.objectUrl);
    // The requested speed is already encoded by the server provider.
    this.audio.playbackRate = 1;
    await this.audio.play();
    return new Promise((resolve, reject) => {
      const settle = (error) => {
        if (this.settle !== settle) return;
        this.settle = null;
        if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
        this.objectUrl = null;
        this.audio = null;
        if (error) reject(error);
        else resolve();
      };
      this.settle = settle;
      this.audio.onended = () => settle();
      this.audio.onerror = () => settle(new Error('音频播放失败'));
    });
  },
  pause() {
    if (this.audio) this.audio.pause();
  },
  resume() {
    if (this.audio) this.audio.play();
  },
  stop() {
    const settle = this.settle;
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
      this.audio = null;
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    if (settle) settle();
  },
};

const Player = {
  segments: [],
  idx: 0,
  playing: false,
  paused: false,
  rate: 1,
  session: 0, // guards against stale utterance onend events

  get useServer() {
    return ServerTts.available;
  },

  playFrom(i) {
    this.stop();
    this.session++;
    const mySession = this.session;
    this.idx = Math.max(0, Math.min(i, this.segments.length - 1));
    this.playing = true;
    this.paused = false;
    if (this.useServer) this.playServerCurrent(mySession);
    else {
      // Chrome ignores speak() called in the same tick as cancel()
      setTimeout(() => {
        if (mySession === this.session) this.speakCurrent();
      }, 60);
    }
  },

  playAll() {
    this.playFrom(0);
  },

  supported() {
    return !this.useServer && Tts.supported;
  },

  speakCurrent() {
    if (!this.supported()) {
      toast('此浏览器不支持语音合成，请换 Chrome / Edge 🍋');
      this.stop();
      return;
    }
    if (this.idx >= this.segments.length) {
      this.finish();
      return;
    }
    const seg = this.segments[this.idx];
    highlightSeg(this.idx);
    $('playStatus').textContent = `第 ${this.idx + 1}/${this.segments.length} 段 · ${seg.speaker}`;
    const u = new SpeechSynthesisUtterance(seg.text);
    u.lang = 'zh-CN';
    if (Tts.voice) {
      u.voice = Tts.voice;
      u.lang = Tts.voice.lang;
    }
    u.rate = this.rate;
    const me = this;
    const mySession = this.session;
    u.onend = () => {
      if (!me.playing || mySession !== me.session) return; // stopped or superseded
      me.idx++;
      const pause = Number(seg.pauseAfterMs) || 0;
      if (pause > 0) {
        // intentional dramatic pause between segments
        setTimeout(() => {
          if (me.playing && mySession === me.session) me.speakCurrent();
        }, pause);
      } else {
        me.speakCurrent();
      }
    };
    u.onerror = () => {
      if (me.playing && mySession === me.session) me.finish();
    };
    window.speechSynthesis.speak(u);
  },

  async playServerCurrent(mySession) {
    if (!this.playing || mySession !== this.session) return;
    if (this.idx >= this.segments.length) return this.finish();
    const seg = this.segments[this.idx];
    highlightSeg(this.idx);
    $('playStatus').textContent = `合成第 ${this.idx + 1}/${this.segments.length} 段…`;
    try {
      await ServerTts.play([{ text: seg.text, pauseAfterMs: 0 }], this.rate);
      if (!this.playing || mySession !== this.session) return;
      this.idx++;
      const pause = Number(seg.pauseAfterMs) || 0;
      setTimeout(() => this.playServerCurrent(mySession), pause);
    } catch (e) {
      if (!this.playing || mySession !== this.session) return;
      toast(`服务器语音失败，改用浏览器朗读：${e.message}`);
      ServerTts.available = false;
      this.playFrom(this.idx);
    }
  },

  togglePause() {
    if (!this.playing) {
      this.playAll();
      setPlayBtn('pause');
      return;
    }
    if (this.paused) {
      if (this.useServer) ServerTts.resume();
      else window.speechSynthesis.resume();
      this.paused = false;
      setPlayBtn('pause');
      $('playStatus').textContent = '播放中';
    } else {
      if (this.useServer) ServerTts.pause();
      else window.speechSynthesis.pause();
      this.paused = true;
      setPlayBtn('play');
      $('playStatus').textContent = '已暂停';
    }
  },

  replay() {
    this.playAll();
    setPlayBtn('pause');
  },

  stop() {
    this.session++; // invalidate in-flight utterances
    this.playing = false;
    this.paused = false;
    if (this.supported()) window.speechSynthesis.cancel();
    ServerTts.stop();
    highlightSeg(-1);
    setPlayIdle();
  },

  setRate(r) {
    this.rate = r;
    if (this.playing) {
      // restart current segment with the new rate
      const i = this.idx;
      this.playFrom(i);
      setPlayBtn('pause');
    }
  },

  speakText(text) {
    // one-off utterance (expressions etc.)
    if (this.useServer) {
      ServerTts.play(text, this.rate).catch((e) => toast(`语音失败：${e.message}`));
      return;
    }
    if (!Tts.supported) {
      toast('此浏览器不支持语音合成 🍋');
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    if (Tts.voice) {
      u.voice = Tts.voice;
      u.lang = Tts.voice.lang;
    }
    u.rate = this.rate;
    window.speechSynthesis.speak(u);
  },

  finish() {
    this.playing = false;
    highlightSeg(-1);
    setPlayIdle();
    $('playStatus').textContent = '播完啦 · 该你说了 💬';
  },
};

function highlightSeg(i) {
  document.querySelectorAll('#transcript .seg').forEach((el) => {
    el.classList.toggle('active', Number(el.dataset.i) === i);
  });
  if (i >= 0 && state.revealed) {
    const el = document.querySelector(`#transcript .seg[data-i="${i}"]`);
    if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function setPlayBtn(kind) {
  $('playBtn').textContent = kind === 'pause' ? '⏸' : '▶';
}
function setPlayIdle() {
  setPlayBtn('play');
  $('playStatus').textContent = '未播放';
}

// ---------- chat ----------
function appendPartnerFirstTurn(story) {
  const area = $('chatArea');
  area.innerHTML = '';
  const div = document.createElement('div');
  div.className = 'msg partner';
  div.textContent = '听完啦？跟我说说你的看法吧——你觉得这件事怎么样？';
  area.appendChild(div);
}

function appendUserMsg(text) {
  const area = $('chatArea');
  const div = document.createElement('div');
  div.className = 'msg user';
  div.textContent = text;
  area.appendChild(div);
  area.scrollTop = area.scrollHeight;
}

function appendPartnerMsg(data) {
  const area = $('chatArea');
  const div = document.createElement('div');
  div.className = 'msg partner';
  if (data.demo) {
    const tag = document.createElement('span');
    tag.className = 'demo-tag';
    tag.textContent = '演示回复（内置示例，非针对你的发言生成）';
    div.appendChild(tag);
  }
  div.appendChild(document.createTextNode(`${data.reaction} ${data.followUp}`));
  area.appendChild(div);

  const s = data.suggestion;
  if (s && s.heard && s.natural) {
    const card = document.createElement('div');
    card.className = 'suggestion';
    const title = document.createElement('div');
    title.className = 's-title';
    title.textContent = '💡 更自然的说法';
    const line = document.createElement('div');
    const heard = document.createElement('span');
    heard.className = 'heard';
    heard.textContent = s.heard;
    const arrow = document.createTextNode(' → ');
    const natural = document.createElement('b');
    natural.textContent = s.natural;
    line.append(heard, arrow, natural);
    const note = document.createElement('div');
    note.textContent = s.note || '';
    note.style.color = 'var(--ink-soft)';
    card.append(title, line, note);
    area.appendChild(card);
  }
  area.scrollTop = area.scrollHeight;
}

function appendTyping() {
  const area = $('chatArea');
  const div = document.createElement('div');
  div.className = 'typing';
  div.id = 'typingIndicator';
  div.textContent = '对方正在输入…';
  area.appendChild(div);
  area.scrollTop = area.scrollHeight;
}
function removeTyping() {
  const t = $('typingIndicator');
  if (t) t.remove();
}

async function sendMessage(text) {
  const message = (text || $('chatInput').value).trim();
  if (!message || !state.story) return;
  $('chatInput').value = '';
  appendUserMsg(message);
  appendTyping();
  try {
    const data = await api('/api/chat', {
      story: state.story,
      history: state.history,
      message,
      usedExpressions: state.usedExpressions,
    });
    removeTyping();
    appendPartnerMsg(data);
    state.history.push({ role: 'user', content: message });
    state.history.push({ role: 'partner', content: `${data.reaction} ${data.followUp}` });
    state.usedExpressions = [...new Set([...state.usedExpressions, ...(data.usedExpressions || [])])];
    renderTargetReview();
  } catch (e) {
    removeTyping();
    appendPartnerMsg({
      reaction: `哎呀，我这边出了个小状况：${e.message}`,
      followUp: '可以再发一遍吗？',
      suggestion: { heard: '', natural: '', note: '' },
      demo: state.demoMode,
    });
  }
}

// ---------- speech recognition (STT) ----------
const stt = { rec: null, listening: false, finalText: '', supported: null };

function ensureRecognition() {
  if (stt.rec || stt.supported === false) return stt.rec;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    show($('sttNote'), true);
    const mic = $('micBtn');
    mic.disabled = true;
    mic.title = '此浏览器不支持语音输入';
    mic.style.opacity = '0.4';
    stt.supported = false;
    return null;
  }
  try {
    const rec = new SR();
    rec.lang = 'zh-CN';
    rec.interimResults = true;
    rec.continuous = true;
    rec.onstart = () => {
      stt.listening = true;
      $('micBtn').classList.add('recording');
      $('chatInput').placeholder = '在听……说吧 🎤';
      $('sttReview').textContent = '正在识别…再点一次麦克风停止。';
      show($('sttReview'), true);
    };
    rec.onresult = (ev) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (r.isFinal) stt.finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      $('chatInput').value = stt.finalText + interim;
    };
    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed') {
        toast('麦克风权限被拒绝了，可以在浏览器地址栏重新允许 🎤');
      } else if (ev.error === 'no-speech') {
        toast('没听到声音，再试一次？');
      }
    };
    rec.onend = () => {
      stt.listening = false;
      $('micBtn').classList.remove('recording');
      $('chatInput').placeholder = '用中文说说你的看法……';
      const transcript = $('chatInput').value.trim();
      if (transcript) {
        $('sttReview').textContent = '识别完成：请先检查或编辑上面的文字，确认后再点“发送”。';
        show($('sttReview'), true);
        $('chatInput').focus();
      } else {
        show($('sttReview'), false);
      }
    };
    stt.rec = rec;
    stt.supported = true;
    return rec;
  } catch (e) {
    // some Chromium builds construct but cannot start the recognizer
    show($('sttNote'), true);
    console.error('[stt]', e);
    stt.supported = false;
    return null;
  }
}

function toggleMic() {
  const rec = ensureRecognition();
  if (!rec) {
    if (!stt.supported) toast('此浏览器不支持语音输入，直接打字也可以 🍉');
    return;
  }
  if (stt.listening) {
    rec.stop();
    return;
  }
  stt.finalText = '';
  try {
    rec.start();
  } catch (_) {
    toast('麦克风启动失败，检查一下权限？');
  }
}

// ---------- delegated event wiring (survives any DOM swap) ----------
document.addEventListener('click', (e) => {
  const hit = (sel) => e.target.closest(sel);

  const modeCard = hit('.mode-card');
  if (modeCard) return chooseMode(modeCard.dataset.mode);

  if (hit('#homeBtn')) {
    Player.stop();
    return showScreen('home');
  }
  const back = hit('[data-back]');
  if (back) return showScreen(back.dataset.back);

  if (hit('#scrubBtn')) {
    const ta = $('topicInput');
    ta.value = scrub(ta.value);
    toast('已替换邮箱 / 链接 / 手机号 / @账号。姓名和单位请再自查一下 🔍');
    return;
  }
  if (hit('#generateBtn')) return generateStory();

  const chip = hit('#sampleTopics .chip-btn');
  if (chip) {
    $('topicInput').value = chip.textContent;
    $('charCount').textContent = String(chip.textContent.length);
    return;
  }

  const vocab = hit('.vocab-choice');
  if (vocab) return toggleVocabulary(vocab.dataset.term);

  if (hit('#revealBtn')) return toggleReveal();

  const seg = hit('#transcript .seg');
  if (seg) {
    Player.segments = state.story ? state.story.segments : [];
    return Player.playFrom(Number(seg.dataset.i));
  }

  const speakBtn = hit('.expr-speak');
  if (speakBtn) {
    Player.stop();
    return Player.speakText(speakBtn.dataset.speak || '');
  }

  if (hit('#playBtn')) {
    if (!state.story) return;
    Player.segments = state.story.segments;
    Player.togglePause();
    return;
  }
  if (hit('#replayBtn')) {
    if (!state.story) return;
    Player.segments = state.story.segments;
    return Player.replay();
  }
  if (hit('#stopBtn')) return Player.stop();

  if (hit('#sendBtn')) return sendMessage();

  if (hit('#micBtn')) return toggleMic();

  const quick = hit('.quick');
  if (quick) return sendMessage(quick.dataset.quick);
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'topicInput') {
    $('charCount').textContent = String(e.target.value.length);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.target.id === 'chatInput' && e.key === 'Enter' && !e.isComposing) {
    sendMessage();
  }
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'speedSelect') Player.setRate(Number(e.target.value));
  if (e.target.id === 'voiceSelect') {
    if (ServerTts.available) ServerTts.voice = e.target.value;
    else Tts.setVoiceByIndex(e.target.value);
  }
});

// ---------- boot ----------
function populateServerVoices() {
  const sel = $('voiceSelect');
  sel.innerHTML = '';
  const note = $('voiceNote');
  if (ServerTts.provider === 'azure') {
    AZURE_VOICES.forEach((v) => {
      const opt = document.createElement('option');
      opt.value = v.v;
      opt.textContent = v.label;
      sel.appendChild(opt);
    });
    sel.value = ServerTts.voice;
    note.textContent = '微软 Azure 神经语音 · chat 语气风格 + 停顿（服务端合成，任何浏览器都能听）';
  } else {
    const opt = document.createElement('option');
    opt.value = ServerTts.voice;
    opt.textContent = '服务端默认声音';
    sel.appendChild(opt);
    note.textContent = '服务端合成（OpenAI 兼容）· 声音可在 .env 里配置';
  }
}

function refreshHealth() {
  return api('/api/health')
    .then((health) => {
      state.demoMode = Boolean(health.demoMode);
      // Demo banner defaults to visible (safe); hide only when keys exist.
      show($('demoBanner'), state.demoMode);
      if (health.tts && health.tts.serverConfigured) {
        ServerTts.available = true;
        ServerTts.provider = health.tts.provider;
        populateServerVoices();
      }
    })
    .catch(() => {
      /* server unreachable — demo banner stays visible (safe default) */
    });
}

function loadVocabulary() {
  return api('/api/vocabulary')
    .then((data) => {
      state.vocabulary = Array.isArray(data.expressions) ? data.expressions : [];
      if (!state.selectedExpressions.length) {
        state.selectedExpressions = state.vocabulary.slice(0, 3).map((item) => item.term);
      }
      renderVocabularyChoices();
    })
    .catch(() => {
      $('vocabCount').textContent = '目标表达暂时加载失败，请刷新重试';
    });
}

Tts.initVoices();
refreshHealth();
loadVocabulary();
