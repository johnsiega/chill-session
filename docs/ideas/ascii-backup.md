# ASCII look: a backup if the Phase 2 room underwhelms

Status: an idea, not planned work. Read on 2026-12-11; nothing here has been run yet.

## The tool

[neethanwu/ascii-art](https://github.com/neethanwu/ascii-art) (MIT, Python 3.8+, Pillow + NumPy + pyfiglet) converts **images, text or video into ASCII art offline**. There are no AI calls, so it fits "no AI at runtime" and costs nothing.

- **Styles:** classic (density ramp), braille, block (`█▓▒░`), edge (Sobel), dot-cross, halftone, particles, retro-art (amber block + Atkinson dither) and terminal (matrix green).
- **Colour:** grayscale, **original** (per-character RGB), matrix, amber or a custom hex. Background: dark, light or **transparent**.
- **Exports:** txt, svg, **png**, html, gif, an **interactive** HTML canvas page (spring-physics mouse push/attract plus animations: noise-field, intervals, beam-sweep, glitch, crt) and a self-contained React `.tsx`.
- **Text:** FIGlet banners in 14 fonts (`ansi_shadow` gives chunky block letters).
- **Windows:** the README says macOS/Linux, because `setup.sh` builds a venv at `.venv/bin`. We'd skip that and run `scripts/convert.py` with our own Python plus `pip install numpy pyfiglet`.

The key point: **it is a filter, not a generator.** It still needs pictures to convert, and the approved Rowdy PNGs are exactly that. So an ASCII look adds no new spend; the 15 approved sprites (21 once the props are done) are the input.

## Use cases for Chill Session, smallest first

1. **ASCII title and names (works with any look).** FIGlet `ansi_shadow` for the landing title "CHILL SESSION", and for the NPC banner names and the dialogue-box header. These are generated once at build time as text and drawn as DOM text, so they stay real text a screen reader can read.
2. **ASCII skin for the same room.** At build time, run each approved PNG through `block` or `braille` with `--color original --background transparent --export png`. Pixi draws those PNGs instead, with the same layout, iso maths, depth sort and slots. It's a second kit (`rowdy-ascii`) beside `rowdy`, which fits John's "let the user pick the theme". Cost: a build script and one kit entry, with no renderer change.
3. **Now-playing mood.** Choose the style from ReccoBeats data, the "let the data speak" rule for Phase 6. For example, high energy → `block` + `glitch`, low energy → `braille` + `noise-field`, tempo → animation speed. Only for the ASCII kit.
4. **Full text-mode room (the big version).** Draw the whole room as a character grid on a 2D canvas, like their `renderer.js`: each sprite stored as chars plus base64 RGB, the mouse or keyboard cursor pushing characters aside, and a `crt` sweep. This replaces the Pixi scene, so it's only worth it if the Pixi room is a clear miss at Gate 2.

## Rules that still hold

- **Album covers are never converted.** They stay `<img>` in a link to Spotify, unfiltered, unscaled and with nothing over them. In an ASCII room, the easel and turntable frames are ASCII and the cover sits in the slot as a real image. The contrast is probably the best part of the look.
- **Accessibility:** ASCII drawn as DOM `<pre>` text reads as noise to a screen reader, so it gets `aria-hidden="true"` and a real label. Animations respect `prefers-reduced-motion`.
- **Licence:** MIT. If we copy any of their code (for example `renderer.js`), keep their copyright notice in that file.

## First step, if we try it

Clone the repo into a scratch folder (outside the project), then convert `mascot-idle`, `couch` and `turntable` in `block`, `braille` and `retro-art` with original colour on a transparent background. Paste them into the same rough room as the mockup and compare. This takes about 15 minutes and costs nothing.
