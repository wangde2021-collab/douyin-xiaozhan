"""封面处理：任意图片 -> 900x1600 (9:16) JPG，居中裁切。
用法：python3 scripts/make_cover.py input.png [assets/cover/cover.jpg]
"""
import sys
from PIL import Image

W, H = 900, 1600
src = sys.argv[1]
dst = sys.argv[2] if len(sys.argv) > 2 else "assets/cover/cover.jpg"

im = Image.open(src).convert("RGB")
scale = max(W / im.width, H / im.height)
im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
left, top = (im.width - W) // 2, (im.height - H) // 2
im.crop((left, top, left + W, top + H)).save(dst, "JPEG", quality=90, optimize=True)
print(f"cover saved: {dst} ({W}x{H})")
