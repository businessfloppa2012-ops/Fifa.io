"""Convert the four-player transparent original source into crisp game artwork."""
import argparse
from pathlib import Path

from PIL import Image


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    sheet = Image.open(args.source).convert("RGBA")
    alpha = sheet.getchannel("A").point(lambda value: 255 if value >= 144 else 0)
    if alpha.getextrema() != (0, 255):
        raise ValueError("The showcase source must have a transparent background")
    sheet.putalpha(alpha)
    names = ("odu", "arias", "kern", "serra")
    destination = Path(__file__).resolve().parents[1] / "public/art/players"
    destination.mkdir(exist_ok=True)
    for index, name in enumerate(names):
        left = round(sheet.width * index / len(names))
        right = round(sheet.width * (index + 1) / len(names))
        subject = sheet.crop((left, 0, right, sheet.height))
        subject = subject.crop(subject.getbbox())
        body = subject.resize((round(subject.width * 96 / subject.height), 96), Image.Resampling.NEAREST)
        frame = Image.new("RGBA", (64, 100))
        frame.paste(body, ((64 - body.width) // 2, 2))
        frame.save(destination / f"{name}-body.png", optimize=True)
        from_top = subject.crop((0, 0, subject.width, round(subject.height * .42)))
        from_top.thumbnail((58, 48), Image.Resampling.NEAREST)
        head = Image.new("RGBA", (64, 48))
        head.paste(from_top, ((64-from_top.width)//2, 48-from_top.height))
        head.save(destination / f"{name}-portrait.png", optimize=True)


if __name__ == "__main__":
    main()
