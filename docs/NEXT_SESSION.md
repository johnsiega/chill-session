# Where to pick up (written 2026-12-11)

Branch `phase-1`. Nothing has been pushed and there's no GitHub repo yet; ask John before creating one.

## Done
- **Phase 0:** done; Gate 0 approved.
- **Phase 1 art:** 16 Rowdy assets are approved in `art/kits/rowdy/`: 4 mascot poses, 5 NPCs, and 7 props (album-easel, turntable, couch, amp-stack, record-crate, guitar-stand, beanbag).
- **Art is closed (John, 2026-12-11):** no more assets and no more generating, because the room was getting too crowded. mini-fridge, skull-lamp, boot-cactus, wall-flyers and speaker-table were generated (18 tries, $0.36) and then dropped. They're still listed in `art/kits/rowdy/assets.json`, which `tests/unit/genAssetCli.test.ts` uses.
- **gen-asset:** every approved asset goes through `scripts/cutout.py` (isnet-anime, after laying the image on flat grey), and a run stops at the first 401, 402 or 403 from OpenRouter.

## Money
- **OpenRouter key:** the limit is **$3.00**, with **$2.05** used: the bake-off $0.83 plus production $1.215. That leaves **$0.95** on the key.
- **Account:** about $5.69 left.

## Next steps, in order
**Gate 1 approved** (2026-12-11): `slot` with `angle` is on the 5 banners, the easel and the turntable; prompt v4 is finalized.

1. All 10 tasks of `docs/superpowers/plans/2026-12-11-typed-room.md` are done; waiting on John's approval of the demo room (the plan's gate). The fans are four creatures (ghost, cat, frog, raptor); only John's character is a skeleton. John approves each red test and the gate. Spec: `docs/superpowers/specs/2026-12-11-typed-room-design.md`.
2. Next round, spec approved and committed: `docs/superpowers/specs/2026-12-11-artist-panel-and-player-design.md` (artist panel, red album box, ASCII player on the Web Playback SDK, sign-in, live room). Plan: `docs/superpowers/plans/2026-12-11-artist-panel-and-player.md`; resume at Task 0, inline, John approving each red test.
