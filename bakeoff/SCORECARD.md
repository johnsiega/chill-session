# Bake-off scorecard (Prompt v2)

Judge the images in your run folder `bakeoff/out/<timestamp>/` **before** you open `key.json`, so you don't know which model made which image.

Score each image 0–2 on each criterion: 0 = no, 1 = sort of, 2 = nailed it.

| Criterion | What to look for |
|---|---|
| **Identity** | `mascot-*` only. Is it unmistakably *your* devil, with horns, the skull clip, the star, the gloves and the boots? |
| **Style lock** | Bold even outlines, flat fills, only one shadow tone, no airbrushing. |
| **Chaos** | Does it feel chaotic: crooked, crowded, mid-bounce? |
| **View** | Is it isometric 3/4 from above, uncropped, and would it sit in an isometric room? |
| **Cutout** | Is the background clean, ideally transparent, and easy to remove? |
| **No junk** | No garbled text, logos, extra characters or real faces. |

| File | Identity | Style | Chaos | View | Cutout | No junk | Total | Notes |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

**Afterwards:**
1. Open `key.json` to see which model made each image.
2. Average the totals per model, and also note the cost per image.
3. The winner becomes our production model.
4. Your top-scoring images become extra style references for Prompt v3.

**Known giveaway:** FLUX has no transparent-background option, so its images arrive on grey. You'll probably spot those, and that's fine: a grey background still means an extra cleanup step (rembg) for every asset.
