# Character art brief

> **Current art (2026-12-11):** realistic "AI short drama" portraits made by Clarine in 即梦 and 通义万相 from the prompts doc (one per character, used for every mood). Stored as `web/src/assets/characters/<id>/neutral.webp`, 512 px, cropped 6% per side so the platforms' corner badges fall outside the round avatar. The illustrated brief below is kept as the fallback spec.

Clarine wants the characters to look **pretty**, like characters you'd follow in a drama, not stick figures. This brief is for an illustrator or an image-generation tool. The app needs, per character: **4 expressions × 1 bust portrait** (shoulders up, facing slightly to the side), transparent PNG or SVG, 1024 × 1024, plus a 256 px crop.

## Shared style (put this in every prompt)
> Clean modern 2D illustration, flat colour with soft cel shading, young Chinese adults in present-day China, attractive and stylish, expressive faces, big clear eyes, simple rounded shapes, friendly mobile-app style similar to modern language-learning apps, solid pastel circle behind the head, no text, no watermark, consistent character across all images.

Expressions for everyone: **neutral-happy, annoyed, shocked, smug/laughing**.

## 302宿舍群 (uni-01)
| id | Name | Look | Colour |
|---|---|---|---|
| laowang | 老王, 20 | tall class monitor, short neat hair, round face, eager eyes, navy varsity jacket | sky |
| tingting | 婷婷, 20 | top student, long straight black hair in a low ponytail, thin gold glasses, cream knit cardigan, calm look | yellow |
| akai | 阿凯, 21 | basketball player, short spiky hair, athletic, grey hoodie with a sweatband, easy grin | coral |

## 合租日记 (flat-01)
| id | Name | Look | Colour |
|---|---|---|---|
| dayu | 大雨, 26 | saleswoman, high sleek ponytail, bold brows, small hoop earrings, coral blazer over a white tee, confident | coral |
| aqing | 阿晴, 27 | graphic designer, glossy chin-length bob with side bangs, small pearl earring, sky-blue oversized shirt, elegant and slightly smug | sky |
| xiaozhou | 小周, 23 | fresh-grad programmer, soft messy fringe, round black glasses, mustard-yellow hoodie, gentle and a bit shy | yellow |

## 办公室那些事 (office-01)
| id | Name | Look | Colour |
|---|---|---|---|
| xiaolin | 小林, 25 | operations specialist, shoulder-length wavy hair, lively face, pastel coral blouse, lanyard badge | coral |
| ajie | 阿杰, 29 | front-end developer, undercut hair, thin silver glasses, black tee under a grey overshirt, deadpan look | sky |
| zhoujie | 周姐, 37 | senior marketing manager, short elegant bob, pearl stud earrings, camel blazer, warm but knowing smile | yellow |

## Off-screen characters
No portraits. They are only talked about.

## Options to get the art
1. **Image AI** (Gemini image, Midjourney, etc.): one character at a time, with the shared style + that row + one expression. Generate the neutral first, then use it as the reference image for the other 3 so the face stays consistent. Note: Google's image models usually need a billed account.
2. **An illustrator** (Fiverr/Xiaohongshu): send this file plus `mockup-playful.png`. 9 characters × 4 expressions = 36 busts.

Files go in `web/src/assets/characters/<id>/<mood>.png` (or `.webp`; `mood` = `neutral | annoyed | shocked | smug`). `<CharacterAvatar>` picks them up at build time and falls back to the SVG placeholder when a file is missing. If only `neutral` exists, it's used for every mood.
