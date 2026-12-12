# Design guide: bright & playful (approved by Clarine, 2026-12-01)

**Owner: Claude.** Zcode implements it in `web/`. Reference screens: `mockup-playful.png`, plus static HTML you can open in a browser: `feed.html`, `player.html`, `mission.html` (copy their exact values).

Feel: **game-like, cheerful, motivating** (think Duolingo energy), with drawn characters front and centre. Not girly, not corporate. Visual first: a screen should never feel like a wall of text.

## Colours

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#FFFFFF` | page background |
| `--ink` | `#2D2A32` | main text |
| `--muted` | `#6C6878` | secondary text (4.5:1 on white) |
| `--line` | `#E5E5EC` | borders, idle button edges |
| `--green` | `#3DBE6B` | primary actions, progress, "done" |
| `--green-dark` | `#2E9E57` | 3D bottom edge of green buttons; green text on light |
| `--green-soft` | `#E9F8EF` | hero / success surfaces |
| `--yellow` | `#FFC93C` | expressions, goals, stars |
| `--yellow-soft` | `#FFF8E1` | expression cards; highlight `#FFE48A` |
| `--coral` | `#FF6B6B` | speaking / mic tab, 大雨, XP |
| `--coral-soft` | `#FFF1F1` | the speaking character's bubble |
| `--sky` | `#4FB3F6` | secondary buttons, tips, 阿晴; text `#2B8ED4` |
| `--sky-soft` | `#E6F5FE` | tip cards |
| `--orange` | `#FF9F43` | streak flame |
| `--grape` | `#9B7BEA` | show colour only (心动观察室); text `#6445C2` |

Each main character owns a colour: **大雨 coral, 阿晴 sky, 小周 yellow** (other shows: pick one each from the same palette).

Show colours (home path, `SHOW_COLOR` in `Feed.tsx`): 心动观察室 grape, 相亲相爱一家人 orange, 热搜预定 coral, 合租 green, 楼里楼外 yellow (ink text on yellow), 办公室 coral, 片场风云 green, 302宿舍 sky. Shows next to each other in the row never share a colour.

## Type
- Latin + numbers: **Nunito** 800–900. Chinese: **Noto Sans SC** 700–900 (500 for long English glosses).
- Dialogue line (the current one): 22 px / 1.7, 700. Titles 22 px 900. Labels 12–13 px 800.
- Never more than ~2 lines of supporting English under a line.

## Shapes & components
- Radius: cards 18–24 px, buttons 16–26 px, pills 999 px.
- **Chunky buttons:** flat fill + a solid bottom edge (`box-shadow: 0 5px 0 <dark>`), pressed = move down 4 px and drop the edge. Primary green; secondary white with `--line` border and edge.
- **Expression highlight in a line:** `#FFE48A` background, 6 px radius, `0 2px 0 #FFC93C` underline; tap to open the expression card (yellow).
- **Mission tiles:** one per `mustUse`; idle = white + grey ring; used = green-soft + green check + green edge.
- **Tip / correction card:** sky-soft, icon square on the left, `heard` struck through → `better` in sky text + 「更地道！」.
- Icons: filled, rounded, colour-coded (no thin line icons). No emoji in UI.
- Touch targets ≥ 44 px. Text contrast ≥ 4.5:1 (yellow is a fill colour, never body-text colour on white).

## Screens (see mockup)
1. **Feed:** greeting + streak flame + gem count → hero card (illustrated episode scene, show + episode pill, title, progress bar, big 继续听) → daily goal ring → horizontal show cards with the lead character.
2. **Player:** ✕ + progress bar + streak → the cast row (speaker big, others faded) → current line in the speaker's colour bubble → expression card → big round controls (prev, 0.8×, play/pause, 拼, next).
3. **Mission:** partner portrait + speech bubble → mustUse tiles → correction card → waveform + big green mic + hint (「按住说话 · 用上「装糊涂」」) → XP reward.

## Characters
The SVG faces in the mockup are **placeholders**. Real portraits follow `characters.md`. Until then, keep the placeholders behind one component (`<CharacterAvatar id mood size />`) so the art can be swapped in without touching screens.

## Language
Everything spoken or written in the app is **standard mainland Mandarin (普通话)**: no Cantonese, no Taiwan usage, no dialect. Browser voices are filtered by `isMandarin()` in `web/src/tts/voices.ts`; server voices must match `zh-CN-<Name>Neural`.
