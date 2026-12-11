# Where to pick up (written 2026-12-11)

Branch `phase-1`. Nothing has been pushed and there's no GitHub repo yet; ask John before creating one.

## Done
- **Phase 0:** done; Gate 0 approved.
- **Phase 1 art:** 15 of 21 Rowdy assets are approved in `art/kits/rowdy/`: 4 mascot poses, 5 NPCs, and 6 props (album-easel, turntable, couch, amp-stack, record-crate, guitar-stand).
- **gen-asset:** every approved asset goes through `scripts/cutout.py` (isnet-anime, after laying the image on flat grey), and a run stops at the first 401, 402 or 403 from OpenRouter.

## Money
- **OpenRouter key:** the limit is now **$3.00**, with **$1.69** used: the bake-off $0.83 plus production $0.855, matching the logs to the cent. That leaves **$1.31** on the key.
- **Account:** about $6.05 left ($6.90 when the brief was written, minus $0.855).

## Next steps, in order
1. Dry run for the 6 remaining props: mini-fridge, skull-lamp, boot-cactus, wall-flyers, speaker-table, beanbag. That's 18 images, about $0.36. Get John's OK, then generate.
   `node scripts/gen-asset.mjs --kit=rowdy --ids=mini-fridge,skull-lamp,boot-cactus,wall-flyers,speaker-table,beanbag --tries=3 --dry-run`
2. John picks one try per prop; approve each with `--approve=... --id=...`.
3. Optional retry: npc-4 seems to face away from the viewer (about $0.05 for 3 tries) if John wants it.
4. Slot rectangles plus the banner angle (a contract change in `AssetRecord`), then **Gate 1**: contact sheet, spend total, the slot change, and whether prompt v4 is "finalized".
5. Phase 2, per the plan (frontend-design for the tokens).

Backup look if Phase 2 underwhelms: `docs/ideas/ascii-backup.md`.
