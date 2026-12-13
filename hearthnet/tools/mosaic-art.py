"""Draws Hearthnet's teletext pictures and writes them to js/art.js.

Every picture is drawn straight at mosaic resolution: one image pixel is one
block of a 2x3 teletext mosaic cell, so a picture W px wide fills W/2 text
columns. After drawing, each 2x3 cell is forced down to two colours (the
real teletext limit: one foreground and one background per cell).

Palette indices follow teletext: 0 black, 1 red, 2 green, 3 yellow,
4 blue, 5 magenta, 6 cyan, 7 white.

Run:  py hearthnet/tools/mosaic-art.py
"""
import itertools
import json
from pathlib import Path

from PIL import Image, ImageDraw

K, R, G, Y, B, M, C, W = range(8)
RGB = [(0, 0, 0), (255, 0, 0), (0, 255, 0), (255, 255, 0),
       (0, 0, 255), (255, 0, 255), (0, 255, 255), (255, 255, 255)]


def canvas(cols, rows, bg=K):
    img = Image.new("P", (cols * 2, rows * 3), bg)
    img.putpalette([v for rgb in RGB for v in rgb])
    return img, ImageDraw.Draw(img)


def two_colour(img):
    """Force every 2x3 cell to its best pair of colours."""
    px = img.load()
    w, h = img.size
    for cy in range(0, h, 3):
        for cx in range(0, w, 2):
            cells = [(x, y) for y in range(cy, min(cy + 3, h)) for x in range(cx, min(cx + 2, w))]
            used = sorted({px[p] for p in cells})
            if len(used) <= 2:
                continue
            counts = {c: sum(1 for p in cells if px[p] == c) for c in used}
            best = None
            for pair in itertools.combinations(used, 2):
                err = 0
                for p in cells:
                    c = px[p]
                    if c in pair:
                        continue
                    err += min(sum((a - b) ** 2 for a, b in zip(RGB[c], RGB[q])) for q in pair)
                # prefer keeping the colours that cover most of the cell
                key = (err, -sum(counts[c] for c in pair))
                if best is None or key < best[0]:
                    best = (key, pair)
            pair = best[1]
            for p in cells:
                c = px[p]
                if c not in pair:
                    px[p] = min(pair, key=lambda q: sum((a - b) ** 2 for a, b in zip(RGB[c], RGB[q])))
    return img


def encode(img):
    w, h = img.size
    data = "".join(str(v) for v in img.get_flattened_data()) if hasattr(img, "get_flattened_data") else "".join(str(v) for v in img.getdata())
    return {"w": w, "h": h, "d": data}


# A 3x5 pixel hand for words drawn inside pictures (only the letters used).
TINY = {
    "A": ["010", "101", "111", "101", "101"], "B": ["110", "101", "110", "101", "110"],
    "D": ["110", "101", "101", "101", "110"], "E": ["111", "100", "110", "100", "111"],
    "G": ["011", "100", "101", "101", "011"], "I": ["111", "010", "010", "010", "111"],
    "K": ["101", "101", "110", "101", "101"], "N": ["110", "101", "101", "101", "101"],
    "O": ["010", "101", "101", "101", "010"], "R": ["110", "101", "110", "101", "101"],
    "S": ["011", "100", "010", "001", "110"], "T": ["111", "010", "010", "010", "010"],
    "U": ["101", "101", "101", "101", "111"], ":": ["000", "010", "000", "010", "000"],
}


def tiny(d, text, x, y, colour):
    for ch in text:
        for j, row in enumerate(TINY[ch]):
            for i, bit in enumerate(row):
                if bit == "1":
                    d.point((x + i, y + j), fill=colour)
        x += 4


# ---------------------------------------------------------------- pictures

def computer():
    """A desktop computer from 1997 with the guestbook on screen."""
    img, d = canvas(36, 21)
    # monitor shell
    d.rectangle([10, 2, 61, 42], fill=W)
    d.rectangle([14, 5, 57, 38], fill=K)          # bezel shadow
    d.rectangle([15, 6, 56, 37], fill=B)          # screen
    # the guestbook on screen, in a 3x5 pixel hand: title bar, two signed entries
    d.rectangle([15, 6, 56, 12], fill=C)
    tiny(d, "GUESTBOOK", 18, 7, B)
    tiny(d, "INGRID:", 17, 15, Y)
    d.rectangle([17, 22, 53, 22], fill=W)
    d.rectangle([17, 24, 44, 24], fill=W)
    tiny(d, "OSKAR:", 17, 27, M)
    d.rectangle([17, 34, 47, 34], fill=W)
    d.rectangle([51, 33, 53, 35], fill=Y)         # cursor block
    # stand
    d.rectangle([30, 43, 41, 45], fill=W)
    # desktop case
    d.rectangle([4, 46, 67, 55], fill=W)
    d.rectangle([8, 49, 27, 50], fill=K)          # floppy slot
    d.rectangle([8, 52, 27, 52], fill=K)
    d.rectangle([60, 49, 61, 50], fill=G)         # power light
    d.rectangle([54, 49, 55, 50], fill=R)         # disk light
    # keyboard
    d.rectangle([2, 58, 69, 62], fill=W)
    for x in range(4, 68, 3):
        d.point((x, 59), fill=K)
        d.point((x + 1, 61), fill=K)
    return img


def flame():
    """The Hearthnet mark: a small fire on two logs."""
    img, d = canvas(6, 5)
    d.polygon([(6, 0), (9, 5), (11, 9), (9, 12), (3, 12), (1, 9), (3, 5)], fill=R)
    d.polygon([(6, 4), (8, 8), (8, 11), (4, 11), (4, 8)], fill=Y)
    d.rectangle([0, 13, 11, 14], fill=M)
    return img


def garden():
    """Mossboard: a raised bed of tomatoes under the sun."""
    img, d = canvas(30, 12)
    d.ellipse([46, 1, 55, 9], fill=Y)
    for i, x in enumerate(range(4, 44, 9)):
        d.line([(x + 2, 30), (x + 2, 8 + (i % 2) * 3)], fill=G, width=2)
        for j in range(3):
            y = 12 + j * 6 + (i % 2) * 3
            d.line([(x + 2, y), (x - 1, y - 2)], fill=G)
            d.line([(x + 3, y + 2), (x + 6, y)], fill=G)
        d.ellipse([x + 4, 15 + (i % 3) * 4, x + 7, 18 + (i % 3) * 4], fill=R)
    d.rectangle([0, 29, 59, 31], fill=M)
    d.rectangle([0, 32, 59, 35], fill=R)
    for x in range(3, 59, 12):
        d.rectangle([x, 33, x + 5, 33], fill=M)
    return img


def choir():
    """Norrköping Community Choir: three singers under a staff of notes."""
    img, d = canvas(30, 12)
    for y in (2, 5, 8, 11):
        d.line([(0, y), (59, y)], fill=W)
    for x, y in [(8, 9), (19, 6), (30, 8), (41, 4), (52, 7)]:
        d.ellipse([x, y, x + 3, y + 2], fill=Y)
        d.line([(x + 3, y + 1), (x + 3, y - 5)], fill=Y)
    for x, col in [(10, C), (27, M), (44, G)]:
        d.ellipse([x, 16, x + 7, 24], fill=col)
        d.rectangle([x + 3, 21, x + 4, 22], fill=K)   # singing mouth
        d.rectangle([x - 2, 26, x + 9, 35], fill=col)
    return img


def bikes():
    """Retro Bikes Östergötland: an old roadster."""
    img, d = canvas(30, 12)
    d.ellipse([3, 14, 22, 33], outline=W, width=2)
    d.ellipse([37, 14, 56, 33], outline=W, width=2)
    d.point((12, 23), fill=W)
    d.point((46, 23), fill=W)
    d.line([(12, 23), (26, 23), (40, 10), (22, 10), (12, 23)], fill=R, width=2)
    d.line([(26, 23), (20, 6)], fill=R, width=2)
    d.line([(40, 10), (46, 23)], fill=R, width=2)
    d.line([(40, 10), (38, 4), (44, 3)], fill=W, width=1)
    d.rectangle([17, 4, 24, 5], fill=Y)              # saddle
    d.rectangle([0, 34, 59, 35], fill=G)
    return img


def railway():
    """Spårvidd, the model railway club: a tank engine on a layout."""
    img, d = canvas(30, 12)
    for i, (x, y, r) in enumerate([(12, 6, 3), (6, 3, 3), (1, 1, 2)]):
        d.ellipse([x - r, y - r, x + r, y + r], fill=W)
    d.rectangle([10, 10, 13, 15], fill=K)
    d.rectangle([10, 9, 14, 15], fill=R)             # chimney
    d.rectangle([8, 15, 38, 27], fill=G)              # boiler and tanks
    d.rectangle([38, 9, 50, 27], fill=G)              # cab
    d.rectangle([41, 12, 47, 17], fill=Y)             # cab window
    d.rectangle([6, 25, 52, 27], fill=K)
    for x in (12, 24, 36, 47):
        d.ellipse([x - 4, 24, x + 4, 32], fill=R)
        d.point((x, 28), fill=K)
    d.rectangle([0, 33, 59, 33], fill=W)
    for x in range(1, 59, 5):
        d.rectangle([x, 34, x + 2, 35], fill=M)
    return img


def office():
    """The studio on Drottninggatan: a lit window on the second floor."""
    img, d = canvas(30, 12)
    d.rectangle([4, 2, 55, 35], fill=M)
    d.rectangle([4, 2, 55, 3], fill=W)
    for row, y in enumerate((6, 15, 24)):
        for i, x in enumerate(range(8, 52, 9)):
            lit = (row == 1 and i in (1, 2)) or (row == 0 and i == 4) or (row == 2 and i == 0)
            d.rectangle([x, y, x + 5, y + 6], fill=Y if lit else B)
    d.rectangle([25, 28, 33, 35], fill=K)            # door
    d.rectangle([24, 26, 34, 27], fill=W)
    return img


def icon(kind):
    """Small 8x4-column pictures for the six things the studio builds."""
    img, d = canvas(8, 4)
    if kind == "guestbook":
        d.rectangle([1, 1, 7, 10], fill=Y)
        d.rectangle([8, 1, 14, 10], fill=Y)
        d.line([(7, 1), (7, 10)], fill=R)
        for y in (3, 5, 7):
            d.line([(2, y), (5, y)], fill=R)
            d.line([(9, y), (13, y)], fill=R)
    elif kind == "webring":
        d.ellipse([2, 0, 13, 11], outline=C, width=2)
        for x, y in [(7, 0), (13, 5), (7, 10), (1, 5)]:
            d.rectangle([x, y, x + 1, y + 1], fill=W)
    elif kind == "forum":
        d.rectangle([0, 0, 15, 2], fill=G)
        for y in (4, 7, 10):
            d.rectangle([0, y, 2, y + 1], fill=W)
            d.rectangle([4, y, 15 - (y % 3) * 2, y], fill=W)
    elif kind == "homepage":
        d.polygon([(8, 0), (15, 5), (1, 5)], fill=R)
        d.rectangle([3, 6, 13, 11], fill=W)
        d.rectangle([7, 8, 9, 11], fill=B)
    elif kind == "chat":
        d.rectangle([0, 0, 10, 5], fill=C)
        d.rectangle([2, 6, 3, 7], fill=C)
        d.rectangle([5, 6, 15, 10], fill=M)
        d.rectangle([12, 11, 13, 11], fill=M)
    elif kind == "letter":
        d.rectangle([1, 1, 14, 10], fill=W)
        d.line([(1, 1), (8, 6), (14, 1)], fill=R)
    return img


def main():
    art = {
        "computer": computer(),
        "flame": flame(),
        "garden": garden(),
        "choir": choir(),
        "bikes": bikes(),
        "railway": railway(),
        "office": office(),
    }
    for k in ("guestbook", "webring", "forum", "homepage", "chat", "letter"):
        art[f"icon-{k}"] = icon(k)
    out = {k: encode(two_colour(v)) for k, v in art.items()}
    root = Path(__file__).resolve().parents[1]
    js = ("// Generated by tools/mosaic-art.py — teletext pictures, one digit per mosaic block\n"
          "// (0 black, 1 red, 2 green, 3 yellow, 4 blue, 5 magenta, 6 cyan, 7 white).\n"
          f"window.HEARTH_ART = {json.dumps(out, separators=(',', ':'))};\n")
    (root / "js" / "art.js").write_text(js, encoding="utf-8")
    # a preview sheet for checking the drawings by eye (not shipped)
    prev = Path(__file__).resolve().parent / "art-preview.png"  # gitignored
    sheet = Image.new("RGB", (80 * 8, 80 * 8 * len(art) // 6 + 80), (40, 40, 40))
    x = y = 8
    for k, v in art.items():
        im = two_colour(v).convert("RGB").resize((v.width * 8, v.height * 6), Image.NEAREST)
        if x + im.width > sheet.width:
            x, y = 8, y + row_h + 8
        sheet.paste(im, (x, y))
        row_h = max(im.height, row_h if x > 8 else 0)
        x += im.width + 8
    sheet.save(prev)
    print("wrote", root / "js" / "art.js", "and", prev)


if __name__ == "__main__":
    main()
