# Design guide: grown-up drama (Clarine, 2026-12-24)

**Owner: Claude.** Replaces the bright, playful look of 2026-12-01 (`mockup-playful.png`, `feed.html`, `player.html`, `mission.html` are that older look, kept for history).

Feel: **a legit learning app built like a drama app.** For adults at HSK 5 and up: mature and calm, still fun. The fun comes from the cast and the gossip, not from candy colours. No mascot, no watermelons, no photo-realistic talking faces.

## Colours (`:root` in `web/src/styles.css`)

| Token | Hex | Use |
|---|---|---|
| `--ink` | `#1F1A2E` | text, picked answers, the feedback sheet |
| `--muted` | `#6D657C` | secondary text |
| `--soft`, `--line` | `#F5F3F8`, `#E9E6EE` | quiet surfaces, hairlines |
| `--accent` | `#D8463F` | the one main action on a screen, the current episode, the active tab |
| `--green` | `#2C6E72` (teal) | right, done, today's progress |
| `--yellow` | `#F2B45A` (amber) | expressions: `--yellow-soft` cards, `--highlight` in lines, `--yellow-text` for pinyin |
| `--coral` | same red, `--coral-soft` behind it | wrong answers |
| `--plum`, `--night` | `#5B3054`, `#2A1C3D` | secondary buttons, posters |

Name colours come from each character's clothes (`LOOKS` in `CharacterAvatar.tsx`), dark enough to read on white.

## Type
- Titles, questions and show names: **Noto Serif SC 900** (`--title`). Everything else: **Noto Sans SC** 500/700. Both bundled.
- The current line: 22 px / 1.6, 700. Questions 23 px. Labels 13 px.

## Shapes
- Flat. No 3D button edges, no drop shadows. Radius 12 px for buttons and cards, 9 px for number badges.
- Lists are hairline rows, not stacks of boxed cards.
- Touch targets at least 44 px, text contrast at least 4.5:1. No emoji in the UI.

## The cast (`components/CharacterAvatar.tsx`)
- `Scene`: up to three characters in their show's place. Everyone keeps their spot; whoever speaks steps forward and the others drop back and react.
- `CharacterBust`: one character, no frame. **Still pictures only: mouths never move** (Clarine tried it on 2026-12-24 and it looked unnatural).
- `CharacterAvatar`: small round portrait for lists.
- Faces follow what is being said (`lesson/faces.mjs`): the words first (我的天, 哈哈, 气死), then the line's `tone`. Long lines change face from sentence to sentence, and the listeners react.
- Backdrops: `docs/design/scenes/` (drawn as SVG, blurred, rendered to webp). A new show needs one, plus a tagline in `Feed.tsx`.

## Screens
1. **Home:** the show's poster, one red button to go on, today's goal, the episode list (five nearby, then all), the other shows, HSK drills.
2. **Episode:** scene on top; name, line and tools below; controls fixed at the bottom. Once per episode it stops: "你猜 TA 接下来会说什么？" (`lesson/guess.mjs`).
3. **Exercises:** asked by whoever said the line, in a panel; dark sheet with the answer and a usage note.
4. **开口任务:** the partner in the same panel, face following the reply.
5. **我的** (Clarine approved the design 2026-12-25): the learner's chosen character as a poster, streak week, four stats, one review nudge, the road to HSK 7 with what is left, character medals (grey until earned). Account, AI chat and backup live in 设置, never on 我的.

## Language
Everything spoken or written in the app is **standard mainland Mandarin (普通话)**: no Cantonese, no Taiwan usage, no dialect. Browser voices are filtered by `isMandarin()` in `web/src/tts/voices.ts`; server voices must match `zh-CN-<Name>Neural`.
