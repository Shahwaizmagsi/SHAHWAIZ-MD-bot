import sys
from PIL import Image, ImageSequence
src, base = sys.argv[1], sys.argv[2]
im = Image.open(src)
n = getattr(im, "n_frames", 1)
if n <= 1:
    im.convert("RGBA").save(base + ".png")
    print("static")
else:
    frames, durs = [], []
    for f in ImageSequence.Iterator(im):
        bg = Image.new("RGBA", f.size, (255, 255, 255, 255))
        bg.alpha_composite(f.convert("RGBA"))
        frames.append(bg.convert("RGB"))
        durs.append(f.info.get("duration", 100) or 100)
    frames[0].save(base + ".gif", save_all=True, append_images=frames[1:], duration=durs, loop=0)
    print("anim")
