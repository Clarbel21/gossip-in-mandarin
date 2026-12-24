# Character art

**Current art (2026-12-24): all 24 characters in Clarine's own style**, made by Clarine in ChatGPT. Six moods each: `neutral`, `talking`, `laughing`, `annoyed`, `shocked`, `smug`.

- Files: `web/src/assets/characters/<id>/<mood>.webp`, 512 px, transparent, shoulders touching the bottom edge.
- The six moods of a character must line up (same head size and position), because the app fades from one to the next. `talking` is a face like the others (telling a story), not a moving mouth.
- Source: one 1536 x 1024 sheet per character, 3 x 2: calm, talking, laughing / annoyed, shocked, smug.
- A new character needs the six files and a line in `LOOKS` (`CharacterAvatar.tsx`). `female` must match the voice (`test/castVoices.test.js`). Without art the app shows the first character of the name.

Below: who everyone is, for making new pictures of them. The style notes in the older sections (flat cel shading, realistic portraits) no longer apply.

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

## New shows (2026-12-12)
### 相亲相爱一家人 (family-01)
| id | Name | Look |
|---|---|---|
| jiajia | 佳佳, 28 ♀ | UI designer in Hangzhou, long dark-brown hair worn low, small gold hoops, orange tee, sharp amused eyes |
| haohao | 浩浩, 23 ♂ | fresh graduate studying for the civil-service exam, messy fringe, green hoodie, cheeky grin |
| sanyi | 三姨, 52 ♀ | retired accountant, neat short permed bob, pearl studs, dark-red cardigan, warm but nosy smile |

### 楼里楼外 (neighbors-01)
| id | Name | Look |
|---|---|---|
| laochen | 老陈, 46 ♂ | parcel-station owner, short neat hair going grey, olive work shirt, kind tired face |
| liuayi | 刘阿姨, 63 ♀ | retired primary-school teacher, short grey bob, thin reading glasses, mauve cardigan, upright posture |
| xiaotang | 小唐, 27 ♀ | freelance illustrator, black bob with bangs, round glasses, mustard hoodie, shy curious look |

### 热搜预定 (fans-01)
| id | Name | Look |
|---|---|---|
| tiantian | 甜甜, 20 ♀ | university student and fan photographer, high ponytail, pink hoodie, camera strap on shoulder, bright eyes |
| leige | 磊哥, 27 ♂ | entertainment blogger, undercut, black-framed glasses, black shirt, knowing half-smile |
| xiaoyu | 小鱼, 25 ♀ | ad-agency planner, long wavy black hair, sky-blue blazer, calm skeptical look |

### 心动观察室 (dating-01)
| id | Name | Look |
|---|---|---|
| susu | 苏苏, 29 ♀ | bank wealth manager, soft brown waves, pearl earrings, cream blazer, polished but tired of blind dates |
| acheng | 阿诚, 31 ♂ | fitness coach, short spiky hair, athletic build, red tee, big sincere smile |
| xiaoya | 小雅, 32 ♀ | lawyer, sleek short bob, gold hoops, black blazer, cool level gaze |

### 片场风云 (set-01)
| id | Name | Look |
|---|---|---|
| xiaoqi | 小七, 24 ♀ | script supervisor, long straight black hair, thin glasses, lavender shirt, notebook in hand |
| dafei | 大飞, 33 ♂ | makeup artist, styled hair with a pink tint, small hoop earring, pink blazer, dramatic expression |
| laozhao | 老赵, 50 ♂ | lighting veteran, short greying hair, dark tee, weathered calm face |

## Off-screen characters
No portraits. They are only talked about.

