"""Generates public/icon/{16,32,48,128}.png. Run: python3 scripts/make-icons.py (needs Pillow)."""
from PIL import Image, ImageDraw

def art(S):
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=S * 0.22, fill=(37, 99, 235, 255))
    pad, h, gap = S * 0.2, S * 0.13, S * 0.085  # three "sorted" bars, longest on top
    y = (S - (3 * h + 2 * gap)) / 2
    for w in (0.60, 0.44, 0.28):
        d.rounded_rectangle([pad, y, pad + S * w, y + h], radius=h / 2, fill='white')
        y += h + gap
    return im

for size in (16, 32, 48, 128):
    # Chrome Web Store guideline: the 128px icon is 96px of artwork with 16px transparent padding.
    inner = 96 if size == 128 else size
    a = art(inner * 8).resize((inner, inner), Image.LANCZOS)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.paste(a, ((size - inner) // 2, (size - inner) // 2), a)
    out.save(f'public/icon/{size}.png')
