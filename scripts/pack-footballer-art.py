"""Pack the transparent generated footballer sheets into game-sized PNGs."""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
NAMES = {
    "forwards": ("ronaldo", "messi", "mbappe"),
    "attackers": ("haaland", "salah", "kelly"),
    "midfielders": ("putellas", "bellingham", "bonmati"),
    "keepers": ("alisson", "donnarumma", "earps"),
    "centerbacks": ("van-dijk", "saliba", "dias"),
    "defenders": ("rudiger", "bronze", "hakimi"),
    "fullbacks": ("theo", "batlle", "rodri"),
    "playmakers": ("de-bruyne", "musiala", "kerr"),
}
SOURCE = ROOT / "art-source" / "real-footballer-atlases"
OUTPUT = ROOT / "public" / "art" / "footballers" / "v1"
PIXEL = Image.Resampling.NEAREST
CELL = 64
NATIONAL = json.loads((ROOT / 'src' / 'shared' / 'footballer-kits.json').read_text())


def gutter(alpha, target, radius, horizontal):
    dim = alpha.height if horizontal else alpha.width
    span = range(max(1, target - radius), min(dim - 1, target + radius))
    counts = {}
    for i in span:
        bounds = (0, i, alpha.width, i + 1) if horizontal else (i, 0, i + 1, alpha.height)
        counts[i] = alpha.crop(bounds).histogram()[255]
    return min(span, key=lambda i: counts[i] + abs(target - i) * 0.08)


def fitted(im, width, height, ratio):
    scale = min(ratio, width / im.width, height / im.height)
    return im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), PIXEL)


def save(im, path):
    # Indexed alpha keeps the browser download small while retaining transparent outlines.
    im.quantize(colors=128, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(path, optimize=True)


def national_kit(body, name):
    def rgb(code):
        return bytes.fromhex(code)

    light, shade, shorts = map(rgb, NATIONAL[name])
    im = body.copy()
    pixels = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, alpha = pixels[x, y]
            if not alpha:
                continue
            teal = g > r * 1.28 + 7 and g * 0.58 <= b <= g * 1.45
            navy = im.height * 0.54 < y < im.height * 0.76 and 23 < b < 144 and b > g * 1.25 and g >= r * 0.77
            if teal:
                t = max(0, min(1, (max(g, b) - 50) / 150))
                # White and sky-blue stripes distinguish Argentina at card size.
                band = name == "messi" and y < im.height * 0.57 and int(x * 6 / im.width) % 2 == 0
                highlight = (245, 248, 240) if band else light
                pixels[x, y] = (*(round(a + (b-a) * t) for a, b in zip(shade, highlight)), alpha)
            elif navy:
                t=max(0.2, min(1, b/87))
                pixels[x, y] = (*(round(v*t) for v in shorts), alpha)
    return im


def pack(source, names, variant="actions"):
    walking = variant == "walk"
    columns = 6 if walking else 4
    im = Image.open(source).convert("RGBA")
    alpha = im.getchannel("A").point(lambda v: 255 if v >= 192 else 0)
    # Clear the barely visible halo while retaining the real foreground.
    im.putalpha(alpha)
    ys = [0, *(gutter(alpha, im.height * i // 3, 54, True) for i in (1, 2)), im.height]
    for row, name in enumerate(names):
        top, bottom = ys[row:row + 2]
        mask = alpha.crop((0, top, im.width, bottom))
        xs = [0, *(gutter(mask, im.width * i // columns, im.width // columns // 5 if walking else 85, False) for i in range(1, columns)), im.width]
        poses = []
        for left, right in zip(xs, xs[1:]):
            pose = im.crop((left, top, right, bottom))
            bbox = pose.getbbox()
            if bbox is None or bbox[2] - bbox[0] < (40 if walking else 72) or bbox[3] - bbox[1] < 65:
                raise ValueError(f"{source.name}: incomplete pose for {name}")
            poses.append(pose.crop(bbox))
        body = poses[0]
        atlas = Image.new("RGBA", (CELL * len(poses), CELL))
        for index, pose in enumerate(poses):
            elevation = 4 if variant == "directions" and index == 3 else 0
            small = fitted(pose, 62, 56-elevation, 55 / body.height)
            atlas.alpha_composite(small, (index * CELL + (CELL - small.width) // 2, 60 - small.height-elevation))
        save(atlas, OUTPUT / f"{name}-{variant}.png")
        if variant != "actions":
            print(name, variant, [pose.size for pose in poses])
            continue
        team_body = national_kit(body, name)
        crop = team_body.crop((0, 0, body.width, int(body.height * 0.51)))
        save(fitted(team_body, 150, 220, 1), OUTPUT / f"{name}-body.png")
        save(fitted(crop, 104, 100, 1), OUTPUT / f"{name}-portrait.png")
        print(name, [pose.size for pose in poses])


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--walk", action="store_true", help="Only pack the new walk atlases")
    args = parser.parse_args()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for group, names in NAMES.items():
        if not args.walk:
            for variant, suffix in (("actions", ""), ("directions", "-directions")):
                source = SOURCE / f"{group}{suffix}.png"
                if source.is_file():
                    pack(source, names, variant)
        walking = SOURCE / f"{group}-walk.png"
        if walking.is_file():
            pack(walking, names, "walk")
