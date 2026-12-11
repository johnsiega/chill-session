"""Cut an asset out of its background (flat grey, or transparent that the model only partly honoured).

Usage: python scripts/cutout.py <in.png> <out.png>

rembg's isnet-anime model does the cut. clean() then clears the half-transparent
background grey the model leaves in enclosed gaps, such as between the legs.
"""
import sys

from PIL import Image

MODEL = "isnet-anime"  # Apache-2.0; beat u2net on the canonical mascot (white gloves stay solid)
CLEAR_BELOW = 250  # alpha 250-254 is real grey shading (gloves, skull clip); the leftover smear sits around 50-75
GREY = (167, 167, 168)  # FLUX's flat background; transparent inputs (Seedream props) are laid on it so rembg sees the same


def clean(cut: Image.Image, src: Image.Image, tol: int = 12) -> Image.Image:
    """Return a copy of `cut` (RGBA) where every pixel with alpha 1-249 whose colour in `src` (RGB)
    is within `tol` of the background colour (src's top-left pixel) becomes fully transparent.
    Pixels at alpha 250 and above are never touched. `cut` is not modified."""
    if cut.size != src.size:
        raise ValueError(f"cut is {cut.size} but src is {src.size}")
    out = cut.convert("RGBA")  # always a copy
    px, sp = out.load(), src.convert("RGB").load()
    bg = sp[0, 0]
    for y in range(out.size[1]):
        for x in range(out.size[0]):
            r, g, b, a = px[x, y]
            if 0 < a < CLEAR_BELOW and max(abs(c - d) for c, d in zip(sp[x, y], bg)) <= tol:
                px[x, y] = (r, g, b, 0)
    return out


def cutout(in_path: str, out_path: str) -> None:
    from rembg import new_session, remove  # imported here so clean() stays testable without the model

    img = Image.open(in_path).convert("RGBA")
    src = Image.alpha_composite(Image.new("RGBA", img.size, (*GREY, 255)), img).convert("RGB")
    clean(remove(src, session=new_session(MODEL)), src).save(out_path)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: python scripts/cutout.py <in.png> <out.png>")
    cutout(sys.argv[1], sys.argv[2])
