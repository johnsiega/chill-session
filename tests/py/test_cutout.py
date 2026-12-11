"""Plain-assert tests for scripts/cutout.py. Run: npm run test:py"""
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
from cutout import clean  # noqa: E402

BG = (167, 167, 168)  # the flat grey FLUX gives the canonical mascot
PURPLE = (150, 60, 200)


def images(pixels):
    """pixels: list of (src_rgb, cut_alpha). Returns (cut RGBA, src RGB), one row; the cut keeps the source colour."""
    src = Image.new("RGB", (len(pixels), 1))
    cut = Image.new("RGBA", (len(pixels), 1))
    for x, (rgb, a) in enumerate(pixels):
        src.putpixel((x, 0), rgb)
        cut.putpixel((x, 0), (*rgb, a))
    return cut, src


def row(img):
    return [img.getpixel((x, 0)) for x in range(img.size[0])]


def alphas(img):
    return [p[3] for p in row(img)]


def test_clears_half_transparent_background_grey():
    cut, src = images([(BG, 0), (BG, 60), (BG, 249), ((177, 172, 160), 100)])  # last one is within 12 of BG
    assert alphas(clean(cut, src)) == [0, 0, 0, 0]


def test_keeps_opaque_pixels_even_when_they_are_background_grey():
    cut, src = images([(BG, 0), (BG, 255), (PURPLE, 255)])
    assert alphas(clean(cut, src)) == [0, 255, 255]


def test_keeps_nearly_opaque_grey_shading_inside_the_character():
    # Glove and skull-clip shading is close to the background grey but nearly opaque (alpha 250-254);
    # clearing it punched holes in the gloves on the real mascot.
    cut, src = images([(BG, 0), (BG, 250), (BG, 254)])
    assert alphas(clean(cut, src)) == [0, 250, 254]


def test_keeps_half_transparent_pixels_that_are_not_background_grey():
    cut, src = images([(BG, 0), ((255, 255, 255), 120), (PURPLE, 90), ((180, 167, 168), 100)])  # the last is 13 away: outside tol
    assert alphas(clean(cut, src)) == [0, 120, 90, 100]


def test_background_colour_comes_from_the_top_left_pixel():
    cut, src = images([((200, 200, 200), 0), (BG, 60)])  # BG is not the background here
    assert alphas(clean(cut, src)) == [0, 60]


def test_leaves_colour_channels_unchanged_and_does_not_modify_the_input():
    cut, src = images([(BG, 0), (BG, 60), (PURPLE, 90)])
    before = row(cut)
    out = clean(cut, src)
    assert row(cut) == before
    assert [p[:3] for p in row(out)] == [p[:3] for p in before]


def test_rejects_images_of_different_sizes():
    cut, _ = images([(BG, 0), (BG, 60)])
    _, src = images([(BG, 0)])
    try:
        clean(cut, src)
    except ValueError:
        return
    raise AssertionError("expected ValueError for mismatched sizes")


if __name__ == "__main__":
    failed = 0
    tests = [(n, f) for n, f in sorted(globals().items()) if n.startswith("test_")]
    for name, fn in tests:
        try:
            fn()
            print(f"  ok   {name}")
        except Exception as e:  # report every failure, then exit non-zero
            failed += 1
            print(f"  FAIL {name}: {type(e).__name__}: {e}")
    print(f"{len(tests) - failed} passed, {failed} failed")
    sys.exit(1 if failed else 0)
