"""Build a lossless web sticker from a square app icon or a finished sticker."""
import argparse
from pathlib import Path
from PIL import Image, ImageDraw


def rounded_mask(size, radius):
    mask = Image.new("L", (size * 4, size * 4))
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius * 4, fill=255)
    return mask.resize((size, size), Image.Resampling.LANCZOS)


def make_sticker(icon):
    size, border = 512, 22
    radius = int(size * 0.23)
    full = size + 2 * border
    if icon.width != icon.height:
        raise ValueError("Expected a square app icon")
    icon = icon.convert("RGBA").resize((size, size), Image.Resampling.LANCZOS)
    inner = Image.new("RGBA", (size, size))
    inner.paste(icon, (0, 0), rounded_mask(size, radius))
    plate = Image.new("RGBA", (full, full))
    plate.paste((255, 255, 255, 255), (0, 0, full, full), rounded_mask(full, radius + border))
    plate.alpha_composite(inner, (border, border))
    return plate


def save(source, destination, finished=False):
    with Image.open(source) as image:
        result = image.convert("RGBA") if finished else make_sticker(image)
        destination.parent.mkdir(parents=True, exist_ok=True)
        result.save(destination, "WEBP", lossless=True, method=4)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--finished", action="store_true", help="Keep the supplied border and alpha intact")
    args = parser.parse_args()
    save(args.source, args.destination, args.finished)
