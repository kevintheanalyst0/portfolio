"""Pack every island model into one gzip file: models/island.pack.

Netlify sends .glb files uncompressed (2.1 MB in 45 requests). Packed and gzipped they are about 0.35 MB
in one request. world.js unpacks it into three.js's cache, so the loader never asks for the single files.

Run it again after adding, removing or changing any .glb under models/:
    python3 tools/pack_models.py

Format (before gzip): 4-byte little-endian header length, a JSON header {"kit/name.glb": [offset, length]},
then the GLB bytes back to back. Offsets count from the end of the header.
"""
import gzip
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "models"
OUT = ROOT / "island.pack"

files = sorted(p for p in ROOT.rglob("*.glb"))
index, blobs, offset = {}, [], 0
for p in files:
    data = p.read_bytes()
    index[p.relative_to(ROOT).as_posix()] = [offset, len(data)]
    blobs.append(data)
    offset += len(data)

header = json.dumps(index, separators=(",", ":")).encode()
raw = struct.pack("<I", len(header)) + header + b"".join(blobs)
OUT.write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
print(f"{len(files)} models, {len(raw) / 1e6:.2f} MB -> {OUT.stat().st_size / 1e6:.2f} MB at {OUT.relative_to(ROOT.parent)}")
