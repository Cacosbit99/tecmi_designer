"""Local PNG cutout worker. Image bytes enter stdin and leave stdout."""
import io
import os
import sys
from pathlib import Path

os.environ.setdefault('U2NET_HOME', str(Path(__file__).resolve().parent.parent / 'data' / 'image-models'))
os.environ.setdefault('OMP_NUM_THREADS', '2')
from PIL import Image, ImageOps
from rembg import new_session, remove

Image.MAX_IMAGE_PIXELS = 32_000_000
session = new_session('u2net', providers=['CPUExecutionProvider'])
if '--prepare' in sys.argv:
    print('Modelo local listo.')
    sys.exit(0)
raw = sys.stdin.buffer.read(24 * 1024 * 1024 + 1)
if len(raw) > 24 * 1024 * 1024:
    raise ValueError('La imagen supera 24 MB.')
image = Image.open(io.BytesIO(raw))
if image.width * image.height > 32_000_000:
    raise ValueError('La imagen supera 32 megapíxeles.')
image = ImageOps.exif_transpose(image).convert('RGBA')
result = remove(image, session=session)
# Retain transparency already present in the source.
from PIL import ImageChops
result.putalpha(ImageChops.multiply(result.getchannel('A'), image.getchannel('A')))
output = io.BytesIO()
result.save(output, format='PNG')
sys.stdout.buffer.write(output.getvalue())
