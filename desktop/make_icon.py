"""Build the Windows icon and PNG preview from icon.svg, without any network I/O.

One-time setup: python -m pip install Pillow==12.1.1 playwright==1.62.0
                python -m playwright install chromium
Rebuild:        python desktop/make_icon.py
"""

from io import BytesIO
from pathlib import Path
import struct

from PIL import Image
from playwright.sync_api import sync_playwright


HERE = Path(__file__).resolve().parent
SIZES = (16, 24, 32, 48, 64, 128, 256)
PREVIEW = 512


def render_variants(svg):
    """Use Chromium for SVG gradients and antialias at 2x preview resolution."""
    resolution = 2 * PREVIEW
    variants = {}
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": resolution, "height": resolution})
        page.context.set_offline(True)
        for variant in ("tiny", "small", "normal"):
            source = svg.replace("<svg ", f'<svg class="{variant}" ', 1)
            page.set_content(
                "<!doctype html><style>body{margin:0}svg{display:block;width:100%;height:auto}</style>"
                + source
            )
            raster = page.screenshot(omit_background=True)
            variants[variant] = Image.open(BytesIO(raster)).convert("RGBA")
        browser.close()
    return variants


def render_png(variants, size):
    variant = "tiny" if size <= 24 else "small" if size == 32 else "normal"
    image = variants[variant].resize((size, size), Image.Resampling.LANCZOS)
    data = BytesIO()
    image.save(data, format="PNG", optimize=True)
    return data.getvalue()


def pack_ico(frames):
    # Each entry has its own raster. Re-scaling the largest frame would lose
    # the wider tower and simplified pulses at Windows taskbar sizes.
    directory = bytearray(struct.pack("<HHH", 0, 1, len(frames)))
    offset = len(directory) + 16 * len(frames)
    for size, data in frames.items():
        dimension = size if size < 256 else 0
        directory.extend(struct.pack(
            "<BBBBHHII", dimension, dimension, 0, 0, 1, 32, len(data), offset
        ))
        offset += len(data)
    return bytes(directory) + b"".join(frames.values())


def main():
    variants = render_variants((HERE / "icon.svg").read_text(encoding="utf-8"))
    frames = {size: render_png(variants, size) for size in SIZES}
    ico = pack_ico(frames)
    with Image.open(BytesIO(ico)) as icon:
        for size, data in frames.items():
            image = icon.ico.getimage((size, size))
            if image.tobytes() != Image.open(BytesIO(data)).tobytes():
                raise ValueError(f"ICO frame mismatch at {size}px")
    (HERE / "icon.ico").write_bytes(ico)
    (HERE / "icon.png").write_bytes(render_png(variants, PREVIEW))


if __name__ == "__main__":
    main()
