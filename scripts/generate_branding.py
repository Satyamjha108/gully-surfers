#!/usr/bin/env python3
"""Generate crisp Gully Surfers launcher icons & splash screens for Android."""
import math
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")


def write_png(path: str, width: int, height: int, rgba: bytes) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    rows = bytearray()
    stride = width * 4
    for y in range(height):
        rows.append(0)
        rows.extend(rgba[y * stride : (y + 1) * stride])
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(rows), 6)) + chunk(b"IEND", b"")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(png)


def render_icon(size: int, round_mask: bool = False) -> bytes:
    buf = bytearray(size * size * 4)
    cx = size * 0.5
    cy = size * 0.5
    rad = size * 0.48
    for y in range(size):
        ny = (y - cy) / rad
        for x in range(size):
            nx = (x - cx) / rad
            d = math.hypot(nx, ny)
            idx = (y * size + x) * 4
            if round_mask and d > 0.98:
                buf[idx : idx + 4] = b"\x00\x00\x00\x00"
                continue
            # Deep indigo-navy backdrop
            glow = max(0.0, 1.0 - d * 0.72)
            r = int(11 + 22 * glow)
            g = int(16 + 28 * glow)
            b = int(32 + 54 * glow)
            # Outer saffron-gold ring
            if 0.76 <= d <= 0.90:
                t = (ny + 1.0) * 0.5
                r = 249
                g = int(115 + 90 * (1 - t))
                b = int(22 + 10 * t)
            # Diagonal stylized hoverboard deck + speed stripes
            rot_x = nx * 0.8 - ny * 0.6
            rot_y = nx * 0.6 + ny * 0.8
            if abs(rot_x) < 0.52 and abs(rot_y) < 0.16:
                r, g, b = 34, 211, 238
                if abs(rot_y) < 0.06:
                    r, g, b = 250, 204, 21
            # Bold saffron inner coin/circle
            if d < 0.36:
                r, g, b = 249, 115, 22
                if d < 0.25 and abs(ny) < 0.045:
                    r, g, b = 255, 247, 237
            buf[idx] = max(0, min(255, r))
            buf[idx + 1] = max(0, min(255, g))
            buf[idx + 2] = max(0, min(255, b))
            buf[idx + 3] = 255
    return bytes(buf)


def render_splash(w: int, h: int) -> bytes:
    buf = bytearray(w * h * 4)
    cx = w * 0.5
    cy = h * 0.5
    icon_r = min(w, h) * 0.22
    for y in range(h):
        for x in range(w):
            dx = (x - cx) / icon_r
            dy = (y - cy) / icon_r
            d = math.hypot(dx, dy)
            idx = (y * w + x) * 4
            glow = math.exp(-d * 1.2)
            r = int(11 + 58 * glow)
            g = int(16 + 34 * glow)
            b = int(32 + 28 * glow)
            if 0.78 <= d <= 0.90:
                r, g, b = 249, 115, 22
            rot_x = dx * 0.8 - dy * 0.6
            rot_y = dx * 0.6 + dy * 0.8
            if abs(rot_x) < 0.52 and abs(rot_y) < 0.16:
                r, g, b = 34, 211, 238
            if d < 0.32:
                r, g, b = 250, 204, 21
            buf[idx] = min(255, r)
            buf[idx + 1] = min(255, g)
            buf[idx + 2] = min(255, b)
            buf[idx + 3] = 255
    return bytes(buf)


def main() -> None:
    densities = {
        "mdpi": 48,
        "hdpi": 72,
        "xhdpi": 96,
        "xxhdpi": 144,
        "xxxhdpi": 192,
    }
    for name, sz in densities.items():
        d = os.path.join(RES, f"mipmap-{name}")
        write_png(os.path.join(d, "ic_launcher.png"), sz, sz, render_icon(sz, False))
        write_png(os.path.join(d, "ic_launcher_round.png"), sz, sz, render_icon(sz, True))
        write_png(os.path.join(d, "ic_launcher_foreground.png"), sz, sz, render_icon(sz, False))

    splash_sizes = {
        "drawable": (480, 320),
        "drawable-port-mdpi": (320, 480),
        "drawable-port-hdpi": (480, 800),
        "drawable-port-xhdpi": (720, 1280),
        "drawable-port-xxhdpi": (960, 1600),
        "drawable-port-xxxhdpi": (1280, 1920),
        "drawable-land-mdpi": (480, 320),
        "drawable-land-hdpi": (800, 480),
        "drawable-land-xhdpi": (1280, 720),
        "drawable-land-xxhdpi": (1600, 960),
        "drawable-land-xxxhdpi": (1920, 1280),
    }
    for folder, (sw, sh) in splash_sizes.items():
        write_png(os.path.join(RES, folder, "splash.png"), sw, sh, render_splash(sw, sh))
    print("Generated Gully Surfers Android branding assets.")


if __name__ == "__main__":
    main()
