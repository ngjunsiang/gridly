#!/usr/bin/env python3
"""Generates gridly's PWA icons (simple grid motif, no dependencies).

Usage: python3 scripts/generate-icons.py [output_dir]
Writes icon-192.png and icon-512.png into the output directory
(default: icons/ next to this script's repo root).
"""
import struct
import sys
import zlib
from pathlib import Path

BLUE = (33, 150, 243)    # #2196f3 (matches theme-color)
WHITE = (255, 255, 255)


def chunk(tag: bytes, data: bytes) -> bytes:
    return (struct.pack(">I", len(data)) + tag + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))


def png_bytes(size: int) -> bytes:
    # 3x3 white grid on blue, centred inside the maskable safe zone
    margin = round(size * 0.20)          # keep content in the safe zone
    line = max(round(size * 0.055), 3)   # grid line thickness
    span = size - 2 * margin             # grid outer size
    cell = span / 3

    def pixel(x: int, y: int) -> tuple:
        rel_x, rel_y = x - margin, y - margin
        if not (0 <= rel_x < span and 0 <= rel_y < span):
            return BLUE
        for i in (1, 2):  # interior grid lines at 1/3 and 2/3
            offset = round(i * cell)
            if offset - line // 2 <= rel_x < offset - line // 2 + line:
                return WHITE
            if offset - line // 2 <= rel_y < offset - line // 2 + line:
                return WHITE
        return BLUE

    raw = bytearray()
    for y in range(size):
        raw.append(0)  # filter: none
        for x in range(size):
            raw.extend(pixel(x, y))

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)  # 8-bit RGB
    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", ihdr)
            + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
            + chunk(b"IEND", b""))


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    out_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "icons"
    out_dir.mkdir(parents=True, exist_ok=True)
    for size in (192, 512):
        path = out_dir / f"icon-{size}.png"
        path.write_bytes(png_bytes(size))
        print(f"wrote {path}")


if __name__ == "__main__":
    main()
