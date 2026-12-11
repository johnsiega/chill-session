# Asset master prompt: EPDA history

The live prompt is `bakeoff/prompts.json`. This file records how it got there and why.

## Structure, and why

| Technique | How it's used | Why |
|---|---|---|
| **Task decomposition** | Fixed blocks: Style, Tone, Character lock, Subject, View, Background, Avoid. Only Subject changes from asset to asset. | If the style text never changes, the style can't drift. |
| **Few-shot by image** | The mascot is always the reference image. Approved assets are added as extra references from v3 on. | Pictures pin a style down better than words. |
| **Generated knowledge** | The Style block is a written style guide: line weight, shadow count, what's banned. | The model gets explicit rules instead of a vague mood. |
| **Self-consistency** | 2–4 generations per asset, and the best one is kept. | Cheap: about $0.01–0.03 per image. |
| *Not used:* persona, chain-of-thought | — | Image models don't reason step by step, and "you are an expert" changes nothing. |

## v1 (2026-12-11)

The look switched from airbrushed to a flat "modern rubber-hose" cartoon. The original mascot already has the rubber-hose traits: noodle limbs, white gloves, big boots.

Rules added in v1:
- **"Exactly ONE shadow tone"**, to stop the drift back to airbrushing.
- **"No album covers / text"**, because real Spotify artwork is the only cover art allowed in the room, and AI-drawn text comes out garbled.
- **Grey background, not a coloured one**, because colour bleeds into the purple mascot.

## v2 (2026-12-11)

The Socratic answer was: one word a stranger should feel is **chaotic**.

Change: a TONE line, with the chaos kept to what's drawn rather than how. Messy content is fine; messy rendering would break consistency between assets.

The bake-off tests v2 on three models:
- the mascot (identity);
- a record crate (style without a character);
- an original superfan NPC (style carried over to a new character, with no real-person likeness).

**v2 fix before the paid run:** `mascot.png` is the airbrushed original. Image models weight a reference image more than prompt text, so it would pull every result back toward airbrushed shading. Each test now has a REFERENCE USE line:
- **Mascot:** use the reference for identity only, redraw it flat.
- **NPC:** use it for design language only, and don't draw the mascot.
- **Prop:** sends no reference at all.

**The key lesson for v3:** the first production gate is the winning model's **flat redraw of the mascot**. Once John approves it, it replaces `mascot.png` as the canonical reference for everything after.

## Bake-off round 1 (2026-12-11): Nano Banana 3 only, $0.26 for 5 images

FLUX and Seedream were blocked by the OpenRouter account's Zero Data Retention setting, which those endpoints don't meet. One Nano Banana mascot run was blocked too.

| Image | Verdict |
|---|---|
| `npc-02`, `npc-15` | **Best of the round.** Clearly a new character in the same rubber-hose language, with blank banners as asked. John's pick: npc-02. |
| `prop-01`, `prop-07` | Strong style, real chaos, plain sleeves, roughly 3/4 view. |
| `mascot-03` | Identity mostly held (horns, skull clip, piercing, gloves, boots), but it has **three legs**, and the star moved from the face to the body. |

Notes for v3:
- **Anatomy count line:** "exactly two arms and two legs". Use simpler poses; "one leg over the armrest" confused the model.
- **Star placement:** "red star on the left cheek, on the face, not the body".
- **Background:** `background: transparent` was ignored, and the model painted grungy grey texture instead. Ask for a "flat, solid, uniform light grey with no texture or grain", then cut out with rembg.
- **Cost:** about $0.05 per image at 1K, so $7.74 covers roughly 140 images. Tight for about 60 assets at 2 tries each; the cheaper models matter.

## Bake-off round 2 (2026-12-11): FLUX 3.1 vs Seedream 5.5, $0.23 for 12 images

The ZDR block came from a workspace guardrail on the API key; the account-level switches were already off.

John's blind ranking, unblinded:

| Test | 1st | 2nd | 3rd | 4th | Winner |
|---|---|---|---|---|---|
| Props | prop-02 (Seedream) | prop-09 (Seedream) | prop-03 (FLUX) | prop-01 (FLUX) | **Seedream** |
| NPC | npc-04 (FLUX) | npc-10 (FLUX) | npc-06 (Seedream, 4 arms) | npc-12 (Seedream, off-design) | **FLUX** |
| Mascot | mascot-07 (FLUX) | mascot-05 (Seedream, extra arm) | mascot-08 (FLUX, bendy legs) | mascot-11 (Seedream, 2 extra limbs) | **FLUX** |

What I saw in the winners:
- **mascot-07 (FLUX):** the best identity so far, with the star on the cheek, the skull clip, the piercing and the angry brows. But the shading is still soft (pulled from the airbrushed reference), the gloves are grey, and it added a cast shadow.
- **npc-04 (FLUX):** great energy, but it **copied the mascot's skull clip, star and piercing**, and its sneakers look like a real brand's.
- **prop-02 (Seedream):** **real transparent background**, flat and clean, so no rembg step. A little less chaotic.

**Decision (proposed):** characters (mascot, NPCs) use **FLUX 3.1** at $0.015; props use **Seedream 5.5** at $0.02 with a transparent background. Nano Banana (round 1) drew the flattest, most chaotic style, but costs about 3× more and botched anatomy. It's kept for round 3 only.

## v3 (2026-12-11)

- **ANATOMY block:** "EXACTLY two arms and two legs, each attached". Extra limbs were the most common failure across all three models.
- **Character lock:** star "on the LEFT CHEEK, never the body"; "PURE WHITE gloves" (FLUX copied the reference's grey).
- **NPC reference use:** an explicit list of what not to copy: no skull clip, star, piercing or horns.
- **AVOID:** "brand marks on clothes or shoes (no swooshes or stripes)".
- **Background:** "flat, solid, uniform… no texture, no grain, no cast shadow".
- **Mascot pose:** simpler ("both legs dangling over the front edge"). Complicated poses produced the extra limbs.

**Round 3 (planned): the canonical flat mascot.** FLUX vs Nano Banana, 4 tries each, mascot test only (about $0.26). John picks one; it replaces `mascot.png` as the reference for everything after.

## Bake-off round 3 (2026-12-11): canonical mascot, FLUX vs Nano Banana, v3, $0.27

John's blind ranking: 02, 05, 08, 01 (all **FLUX**), then 03, 04, 06, 07 (all Nano Banana). A clean sweep.

**mascot-02**, John's #1, is the first image to pass every check:
- exactly two arms and two legs;
- pure white gloves;
- star on the cheek, skull clip and piercing present;
- devil-horn hands.

It still has light soft shading on the head, and the couch stickers came out as garbled pseudo-text.

**The insight:** John's picks consistently prefer FLUX's *clean cartoon with light shading* over Nano Banana's stricter flat look. The prompt should describe the look John actually chooses, not the one we guessed. That's the main lesson of this round.

## v4 (2026-12-11)

- **Reference:** `art/reference/mascot-pick-r3.png` (mascot-02) replaces the airbrushed original. The original stays in `art/reference/mascot.png` as the starting point.
- **STYLE relaxed to match John's taste:** "simple cel shading, at most two tones per colour, plus one small soft highlight on round shapes". Heavy airbrush is still banned.
- **Stickers:** "simple shapes, never words or letters". The garbled couch stickers were text-like.
- **Reference use:** "the approved look: keep identity, proportions and shading style".
- **New `sheet` test:** the mascot standing alone in a neutral pose, with no couch. A reference with furniture in it would put furniture into every later image. The winner becomes the canonical reference: `art/reference/mascot-canonical.png`.
- **KIT blocks added** (`kits` in `prompts.json`, used with `--kit=rowdy` or `--kit=cozy-chaos`). Each holds a palette and prop theme per niche. With these, the per-niche system lives in the prompt: only Subject and Kit change between assets.

**Status: v4 is not finalized.** Waiting on round 4, the standalone `sheet` pose (`node scripts/bakeoff.mjs --only=flux --tests=sheet --runs=4`, about $0.06). John's pick becomes `art/reference/mascot-canonical.png`. EPDA ends when John says "Prompt finalized".

## Round 4 (2026-12-11): canonical standalone mascot, FLUX, v4, $0.06

John's ranking: sheet-01, 04, 02, 03.

**sheet-01** is now `art/reference/mascot-canonical.png`, and `prompts.json` uses it as the reference for every future generation. It shows:
- the character alone in a neutral pose;
- exactly two arms and two legs;
- white gloves;
- skull clip, piercing, star on the cheek and angry brows.

**Status:** v4 plus the canonical reference is the production candidate, and the bake-off is closed. Total spend: about $0.82. Phase 1 confirms it on the first real kit; EPDA closes when John says "Prompt finalized".

## Phase 1, Rowdy mascot poses (2026-12-11): v4, FLUX, $0.18 for 12 images

The first production run, through `scripts/gen-asset.mjs`.

- **Idle and doze: approved** (John picked `mascot-idle-1` and `mascot-doze-1`). Every try kept the character lock, and both cut out cleanly.
- **Vibe a and b: all 6 tries unusable.** Each one surrounded the mascot with a cloud of doodles (skulls, stars, chains, squiggles). The cut-out can't separate them: one try lost a boot, another lost the character almost entirely.
  - **Cause:** the TONE block asks for "stickers, doodles and motion lines", and the vibe subjects added "motion lines around the head". The idle and doze subjects ended with "Nothing else in the picture" and stayed clean.
  - **Fix (Subject only, so the fixed blocks don't change):** the vibe subjects drop the motion lines and end with "The character alone on the empty background: no doodles, stickers, symbols or motion lines anywhere around it."
  - **Lesson for every character asset:** the chaos lives in the pose and the props, never floating around a sprite that gets cut out.
- **Applied before the NPC run:** all 5 NPC subjects end with the same empty-background sentence, so the doodle failure can't repeat there.

## Phase 1, Rowdy NPCs (2026-12-11): v4, FLUX, $0.225 for 15 images

No doodle failures. John picked npc-1-3, 2-1, 3-1, 4-1 and 5-2.
- npc-2's head came out purple, not the hot pink asked for, on all 3 tries.
- The banners are tilted at the 3/4 view, so the engine draws each name slightly rotated to match.

## Before the Rowdy props run (2026-12-11)

- **Per-asset VIEW.** An asset in `assets.json` may carry its own `view`, which replaces the shared VIEW block. Only the cover holders use it: `album-easel` and `turntable` get "VIEW: straight-on front view, camera level with the object, its front face square to the viewer…". Covers are flat DOM images and must never sit on an angled board. Every other prop keeps the isometric 3/4 view.
- **Nothing floating around props.** Seedream returns a transparent background, so loose doodles would ship inside the sprite. Every prop subject ends with "Nothing floating around it: no loose doodles, symbols or motion lines; stickers only on the object itself."

## Phase 1, Rowdy props first half (2026-12-11): v4, Seedream, $0.36 for 18 images

The run stopped after 6 of 12 props because the OpenRouter key hit its $2.00 limit. Reconciled afterwards: OpenRouter shows $1.69 used, which is the bake-off ($0.83) plus production ($0.855) to the cent; the "$2.03" in the refusal was not real spend. John raised the key limit to $3.00. John picked album-easel-2, turntable-2, couch-1, amp-stack-1, record-crate-1 and guitar-stand-1.
- **Transparency is unreliable.** `background: transparent` was ignored on 8 of 18 (solid grey) and only partly honoured on 4. From now on every approved asset goes through `cutout.py`, which lays the image on flat grey first; isnet-anime cut all six picks cleanly, including amp-stack-1's grey disc.
- **Clutter.** Seedream turns a single prop into a scene (every guitar-stand try is a pile of amps, a jacket and sneakers). The 6 remaining prop subjects now add "Only this one object: no other items piled around it." before the nothing-floating sentence.
- **Look-alike sneakers.** record-crate-1, record-crate-2 and couch-3 drew sneakers with a well-known brand's toe-cap shape. John first picked record-crate-1, then swapped to record-crate-3 to avoid them.

## Gate 1 (2026-12-11): Prompt finalized

John approved the Rowdy kit (16 assets, production spend $1.215) and said "Prompt finalized". Prompt v4 plus the canonical reference is final, and this closes the EPDA loop. The "not finalized" notes above are history.
