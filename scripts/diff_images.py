#!/usr/bin/env python3
"""Pixel diff for two screenshots. Prints JSON: size match and diff ratio."""
import json
import sys
from PIL import Image, ImageChops

def load(p):
    return Image.open(p).convert("RGB")

def diff(a, b):
    same = a.size == b.size
    if not same:
        w = min(a.width, b.width)
        h = min(a.height, b.height)
        a = a.crop((0, 0, w, h))
        b = b.crop((0, 0, w, h))
    d = ImageChops.difference(a, b)
    r, g, bl = d.split()
    mx = ImageChops.lighter(ImageChops.lighter(r, g), bl)
    hist = mx.histogram()
    total = a.width * a.height
    changed = sum(hist[1:])  # any channel difference counts (no noise floor)
    return {"same_size": same, "width": a.width, "height": a.height, "diff_ratio": round(changed / total, 5)}

if __name__ == "__main__":
    a, b = load(sys.argv[1]), load(sys.argv[2])
    print(json.dumps(diff(a, b)))
