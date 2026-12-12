# Handoff: five more gossip shows (2026-12-12)

Clarine: "why only 3 story types? add more, in the gossip format."

## What was added
| id | Title | Format | Cast (voice) |
|---|---|---|---|
| family-01 | 相亲相爱一家人 | family WeChat group, calls and video | 佳佳 ♀ Xiaoyi, 浩浩 ♂ Yunxia, 三姨 ♀ Xiaoqiu |
| neighbors-01 | 楼里楼外 | old Hangzhou housing estate, parcel station | 老陈 ♂ Yunze, 刘阿姨 ♀ Xiaozhen, 小唐 ♀ Xiaomeng |
| fans-01 | 热搜预定 | late-night voice room about fictional celebs | 甜甜 ♀ Xiaoyan, 磊哥 ♂ Yunxi, 小鱼 ♀ Xiaochen |
| dating-01 | 心动观察室 | Friday hotpot dating debrief, Shenzhen | 苏苏 ♀ Xiaoxuan, 阿诚 ♂ Yunye, 小雅 ♀ Xiaomo |
| set-01 | 片场风云 | vertical short-drama crew in Hengdian | 小七 ♀ Xiaoxiao, 大飞 ♂ Yunjian, 老赵 ♂ Yunyang |

- Each bible has a fixed cast, off-screen people, running threads and a 10-episode plan.
- Episodes 1–3 of each are hand-written at level 6 (inside the 8–15% gate), built through `writeEpisode` with a stub LLM so tagging, focus, grading and validation are the pipeline's own. Targets are 105 spoken expressions from `data/curriculum/spoken.json` that no earlier episode used.
- Nightly generation now takes every bible in `content/series/` (no hard-coded list). Fewest-episodes-first means the new shows get the nightly slots until they catch up with the old three (~3 weeks at 5/night).
- Home screen: new show colours orange, yellow (ink text), grape; placeholder avatars in `LOOKS`; portrait prompts in `docs/design/characters.md`.

## Fill to 15 (2026-12-12, later)
Clarine: "make sure each story has at least 15 episodes." Bibles of the five new shows now plan episodes 11–15 too. `generate episodes` has two new manual inputs: `upto` (fill each chosen series up to N episodes; series already at N get none) and `endpoint` (`coding-plan` = GLM Coding Plan quota, like `revise`). Run: series `all`, upto `15`, endpoint `coding-plan`. Claude reviews every generated line afterwards.
